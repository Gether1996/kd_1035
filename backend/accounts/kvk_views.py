"""KvK sign-ups (/api/kvk/…): players sign up for rally and / or garrison, each filled in exactly like a march (Gether
11. and 12. 10. 2026) – troop type, commanders with their skills, the build clicked together, armament bonuses – plus a
note; no screenshots since 12. 10. 2026. No rounds and no heading (Gether 20. 10. 2026): a sign-up stays until the
player or the superuser withdraws it; the superuser picks the reviewers. Reviewers
(Player.kvk_reviewer, e.g. R4) and the superuser see every sign-up with the player's marches. Session + CSRF like the
rest of the player API.
"""

import logging
from decimal import Decimal

from django.db import transaction
from django.db.models import Prefetch
from django.shortcuts import get_object_or_404
from django.views.decorators.cache import never_cache
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import BasePermission
from rest_framework.response import Response

from config.api import writes_in_turn

from . import private_images
from .army import BUILD_FIELDS, BuildSerializer, current_of
from .models import APPROVED, KVK_ONLINE, MARCH_STATS, EvaluationSettings, KvkSignup, March, Player, PlayerSettings
from .names import name_key, tidy_name
from .pair_check import PROBLEMS, march_checker, over_caps, rare_excess
from .reminder_views import WriteThrottle, iso
from .views import cannot_post, not_approved, player_of

log = logging.getLogger(__name__)
ROLES = [role for role, _ in KvkSignup.Role.choices]
# up to two sign-ups per role (Gether 22. 10. 2026)
SLOTS = (1, 2)


class IsReviewer(BasePermission):
    def has_permission(self, request, view):
        return private_images.can_review(request.user)


class IsSuperuser(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.is_superuser


class IsSignedPlayer(BasePermission):
    """Any player – with Discord or with an in-game name and a password (Gether 2. 11. 2026: a player signed in on the
    website could not send the sign-up; IsPlayer of the reminders lets in Discord players only, for the bot).
    Approval and the terms are checked by cannot_post."""

    def has_permission(self, request, view):
        return player_of(request.user) is not None


# ---------------------------------------------------------------- data


def army_data(army) -> dict:
    """The army of a march or a sign-up (ArmyFields): commanders with their skills, the armament bonuses (numbers with
    one decimal), the inscription counts and the build clicked together."""
    values = {field: getattr(army, field) for field in MARCH_STATS}
    values = {field: float(value) if isinstance(value, Decimal) else value for field, value in values.items()}
    return {
        'primary': army.primary,
        'secondary': army.secondary,
        'primary_skills': army.primary_skills,
        'secondary_skills': army.secondary_skills,
        **values,
        'gear': army.gear,
        'formation': army.formation,
        'inscriptions': army.inscriptions,
    }


def march_data(march: March) -> dict:
    return {'id': march.pk, 'position': march.position, 'kind': march.kind, **army_data(march)}


def signup_data(signup: KvkSignup, with_player=False) -> dict:
    data = {
        'id': signup.pk,
        'role': signup.role,
        'slot': signup.slot,
        'kind': signup.kind,
        **army_data(signup),
        # a bonus over its cap – red like on /marches (Gether 19. 10. 2026); the sign-up's own player, R4, the superuser
        'stats_problem': over_caps(signup),
        # two gold or blue inscriptions on one armament, saved before v1.56.6 – the same people
        'inscription_problem': rare_excess(signup),
        'note': signup.note,
        # the survey (Gether 20. 10. 2026): '' and [] for a sign-up from before it
        'budget': signup.budget,
        'online': signup.online,
        'updated_at': iso(signup.updated_at),
    }
    if with_player:
        player = signup.player
        data['player'] = {
            'id': player.pk,
            'name': player.name,
            'ingame_name': player.ingame_name,
            'avatar_url': player.avatar_url,
            'discord_id': player.discord_id,
        }
        data['marches'] = [march_data(march) for march in player.marches.all()]
    return data


def equipment_settings() -> dict:
    """Of the variables of the KvK evaluation only what scores the equipment and the armaments – "Top 5 equip" and the
    "Top 3" of the sign-ups (Gether 23. 10. 2026) score with it; never the pairs, the power or the acclaim."""
    data = EvaluationSettings.load().data or {}
    weights = data.get('marches') if isinstance(data.get('marches'), dict) else {}
    return {
        **{key: data[key] for key in ('equipment', 'armaments') if key in data},
        'marches': {key: weights[key] for key in ('equipment', 'armaments') if key in weights},
    }


def slot_of(value) -> int | None:
    """1 or 2 from the body or the query ("2" too); anything else None"""
    if str(value).strip() not in ('1', '2') or isinstance(value, bool):
        return None
    return int(value)


def signups_of(player: Player) -> list[KvkSignup]:
    return list(KvkSignup.objects.filter(player=player))


# ---------------------------------------------------------------- the player


class SignupSerializer(BuildSerializer):
    """PUT: the sign-up's form (in-game name, role, troops, commanders with skills, note); PATCH: its build and bonuses."""

    ingame_name = serializers.CharField(max_length=32, trim_whitespace=True)
    role = serializers.ChoiceField(choices=KvkSignup.Role.choices)
    kind = serializers.ChoiceField(choices=KvkSignup.Kind.choices)
    note = serializers.CharField(max_length=500, allow_blank=True, default='', trim_whitespace=True)
    # the survey of the form (Gether 20. 10. 2026): how much into the KvK (one) and when online (one or more)
    budget = serializers.ChoiceField(choices=KvkSignup.Budget.choices)
    online = serializers.ListField(child=serializers.ChoiceField(choices=KVK_ONLINE), min_length=1)

    def validate_ingame_name(self, value):
        value = tidy_name(value)
        if not value:
            raise serializers.ValidationError('blank', code='blank')
        return value

    def validate_online(self, value):
        # each once, in the order of the form
        return [key for key in KVK_ONLINE if key in value]

    def validate(self, data):
        # the primary commander is required, like in a march
        if not self.partial and not data.get('primary'):
            raise serializers.ValidationError({'primary': 'required'})
        return super().validate(data)


@never_cache
@api_view(['GET'])
def state(request):
    """The player's rally and garrison sign-ups and what the visitor may do. Anyone may ask (anonymous visitors get
    nothing of their own). A player the superadmin has not approved (or un-approved) gets none either – they stay in the
    database and come back with the approval, like marches (Gether 14. and 20. 10. 2026)."""
    player = player_of(request.user)
    mine = signups_of(player) if player and player.may_post else []
    return Response(
        {
            # rally before garrison, the first before the second
            'signups': [signup_data(s) for s in sorted(mine, key=lambda s: (s.role != 'rally', s.slot))],
            'player': bool(player),
            'ingame_name': player.ingame_name if player else '',
            'approved': bool(player and player.may_post),
            'reviewer': private_images.can_review(request.user),
            'superuser': bool(request.user.is_authenticated and request.user.is_superuser),
        }
    )


@never_cache
@api_view(['PUT', 'PATCH', 'DELETE'])
@permission_classes([IsSignedPlayer])
@throttle_classes([WriteThrottle])
@writes_in_turn
def signup(request):
    """PUT {ingame_name, role, slot?, kind, primary, secondary?, primary_skills?, secondary_skills?, note?, budget, online}:
    sign up as rally or garrison, or change that sign-up (the in-game name is saved on the player too). PATCH {role,
    slot?, gear?, gear_slots?, formation?, inscriptions?, attack?, defense?, health?, damage?}: the build of that sign-up (404 without
    one); `id` in either names the sign-up shown (409 `moved` when another one has its place). DELETE ?role=<rally|garrison>&slot=<1|2>&id=<its id>: withdraw that sign-up (already gone = fine). Up to two per role (Gether 22. 10. 2026),
    slot 1 when left out; a second one only next to a first, and withdrawing the first makes the second the first."""
    player = request.user.player
    if request.method == 'DELETE':
        # an un-approved player does not touch their sign-ups (like marches); the terms are not needed to withdraw one
        if not player.may_post:
            return not_approved()
        role = request.query_params.get('role')
        slot = slot_of(request.query_params.get('slot', 1))
        if role not in ROLES or not slot:
            return Response({'role': 'invalid'}, status=400)
        # the page names the sign-up it shows: a double click or an older tab must not take the second one, which moved
        # up to the first place meanwhile (models._second_signup_moves_up)
        mine = KvkSignup.objects.filter(player=player, role=role)
        pk = request.query_params.get('id')
        if pk is not None and not (pk.isascii() and pk.isdigit() and len(pk) < 19):
            return Response({'id': 'invalid'}, status=400)
        (mine.filter(slot=slot) if pk is None else mine.filter(pk=int(pk))).delete()
        return Response(status=204)
    if blocked := cannot_post(player):
        return blocked
    body = request.data if isinstance(request.data, dict) else {}
    role = body.get('role')
    slot = slot_of(body.get('slot', 1))
    if not slot:
        return Response({'slot': 'invalid'}, status=400)
    saved = KvkSignup.objects.filter(player=player, role=role, slot=slot).first() if role in ROLES else None
    # the page names the sign-up it changes: the superadmin withdrew the first one meanwhile and the second moved up to
    # its place – a page still showing the two must not write over it, nor sign the moved one up again as the second
    pk = body.get('id')
    # null = a new sign-up: one made on another device meanwhile is not written over by the form that does not know it
    if request.method == 'PUT' and 'id' in body and pk is None and saved:
        return Response({'detail': 'moved'}, status=409)
    if type(pk) is int and (
        pk != saved.pk if saved else 0 < pk < 2**63 and KvkSignup.objects.filter(player=player, pk=pk).exists()
    ):
        return Response({'detail': 'moved'}, status=409)
    if request.method == 'PATCH':
        if not saved:
            return Response(status=404)
        # the build and the armament bonuses only – the form (commanders, skills, note…) goes with PUT
        build = {key: value for key, value in body.items() if key in BUILD_FIELDS or key in MARCH_STATS}
        form = SignupSerializer(data=build, partial=True, context={'current': current_of(saved)})
        form.is_valid(raise_exception=True)
        for field, value in form.validated_data.items():
            setattr(saved, field, value)
        saved.save()
        return Response(signup_data(saved))
    form = SignupSerializer(data=body, context={'current': current_of(saved), 'creating': saved is None})
    form.is_valid(raise_exception=True)
    data = form.validated_data
    if not saved and slot > 1 and not KvkSignup.objects.filter(player=player, role=role, slot=slot - 1).exists():
        return Response({'slot': 'first'}, status=400)
    with transaction.atomic():
        name = data.pop('ingame_name')
        # a player without Discord signs in with the in-game name (unique, local_auth.py) – it changes on /account only
        if not player.local:
            player.ingame_name = name
            player.save(update_fields=['ingame_name'])
        mine, _ = KvkSignup.objects.update_or_create(player=player, role=data.pop('role'), slot=slot, defaults=data)
        # one survey for all the player's sign-ups (Gether 20. 10. 2026): the others get the same answers (their
        # "upravené" stays)
        KvkSignup.objects.filter(player=player).exclude(pk=mine.pk).update(budget=mine.budget, online=mine.online)
    return Response(signup_data(mine))


# ---------------------------------------------------------------- reviewers


@never_cache
@api_view(['GET'])
@permission_classes([IsReviewer])
def all_signups(request):
    """Every sign-up with the player (name, in-game name, Discord ID for "Kontaktovať") and their marches. The sign-ups
    of players the superadmin has not approved (or un-approved) or has blocked nobody sees, the superuser neither (Gether
    20. 10. 2026)."""
    signups = (
        KvkSignup.objects.filter(player__in=Player.objects.filter(APPROVED, user__is_active=True))
        .select_related('player__user')
        .prefetch_related('player__marches')
    )
    rows = sorted(
        (signup_data(s, with_player=True) for s in signups),
        # by player, the rally sign-ups before the garrison ones, the first before the second (one card per player)
        key=lambda s: (name_key(s['player']['ingame_name'] or s['player']['name']), s['role'] != 'rally', s['slot']),
    )
    # who has not signed up yet – before KvK the leadership's first question (round of 2. 11. 2026): approved, active
    # players without a sign-up, the superadmin left out; nothing is sent to them, R4 follow up themselves
    waiting = (
        Player.objects.filter(approved=True, inactive=False, user__is_active=True, user__is_superuser=False)
        .filter(kvk_signups__isnull=True)
        .select_related('user')
    )
    unsigned = sorted(
        (
            {
                'id': p.pk,
                'name': p.name,
                'ingame_name': p.ingame_name,
                'discord_id': p.discord_id,
                'avatar_url': p.avatar_url,
            }
            for p in waiting
        ),
        key=lambda p: name_key(p['ingame_name'] or p['name']),
    )
    # the scoring of the equipment for the "Top 3" per troop type above the list (Gether 23. 10. 2026)
    return Response({'signups': rows, 'settings': equipment_settings(), 'unsigned': unsigned})


@never_cache
@api_view(['DELETE'])
@permission_classes([IsSuperuser])
@throttle_classes([WriteThrottle])
def delete_signup(request, signup_id):
    """The superuser withdraws someone's sign-up."""
    get_object_or_404(KvkSignup, pk=signup_id).delete()
    return Response(status=204)


# ---------------------------------------------------------------- superuser: who sees the sign-ups


@never_cache
@api_view(['GET'])
@permission_classes([IsSuperuser])
def reviewers(request):
    """Every active player (with Discord or with an in-game name and a password): the reviewer flag (R4), the approval for marches and KvK sign-ups,
    when they first and last signed in, how many marches they have and which KvK sign-ups (Gether 13. 10. 2026: filters
    like on /marches), and `issues` – how many of their marches are red on /marches (a wrong pair or formation, a bonus
    over its cap, march_checker; read once for the whole list, the queries do not grow with the players)."""
    check = march_checker()
    players = (
        Player.objects.filter(user__is_active=True)
        .select_related('user')
        .prefetch_related(
            Prefetch('kvk_signups', queryset=KvkSignup.objects.only('player_id', 'role')),
            # only what the checker reads
            Prefetch(
                'marches',
                queryset=March.objects.only(
                    'player_id', 'kind', 'primary', 'secondary', 'formation', 'attack', 'defense', 'health', 'damage',
                    'gear', 'inscriptions'
                ),
            ),
        )
    )
    rows = sorted(
        (
            {
                'id': p.pk,
                'name': p.name,
                'ingame_name': p.ingame_name,
                'avatar_url': p.avatar_url,
                'reviewer': p.kvk_reviewer,
                'evaluation_settings': p.evaluation_settings,
                'violations_manager': p.violations_manager,
                'approved': p.approved,
                # hidden in the list until "Zobraziť neaktívnych" (Gether 20. 10. 2026)
                'inactive': p.inactive,
                'created_at': iso(p.created_at),
                'last_login': iso(p.user.last_login) if p.user.last_login else None,
                'marches': len(p.marches.all()),
                # red on /marches (marchHasProblem in core/kvk-api.ts)
                'issues': sum(1 for march in p.marches.all() if any(map(check(march).get, PROBLEMS))),
                # the roles signed up for, each once (two rally sign-ups are one "rally")
                'kvk': sorted({signup.role for signup in p.kvk_signups.all()}),
                'superuser': p.user.is_superuser,
                # without Discord: the superadmin gives a code for a new password, deletes one waiting (local_auth.py)
                'local': p.local,
            }
            for p in players
        ),
        key=lambda p: name_key(p['ingame_name'] or p['name']),
    )
    settings = PlayerSettings.load()
    return Response({'players': rows, 'auto_approve': settings.auto_approve, 'power_locked': settings.power_locked})


@never_cache
@api_view(['PUT'])
@permission_classes([IsSuperuser])
@throttle_classes([WriteThrottle])
def auto_approve(request):
    """PUT {auto_approve: bool} – new players approved at their first sign-in, no Discord message (PlayerSettings)."""
    value = request.data.get('auto_approve') if isinstance(request.data, dict) else None
    if type(value) is not bool:
        return Response({'auto_approve': 'bool'}, status=400)
    PlayerSettings.objects.update_or_create(pk=1, defaults={'auto_approve': value})
    log.info('Auto-approve of new players: %s', value)
    return Response({'auto_approve': value})


@never_cache
@api_view(['PUT'])
@permission_classes([IsSuperuser])
@throttle_classes([WriteThrottle])
def power_lock(request):
    """PUT {power_locked: bool} – players cannot change their power on /account (Gether 18. 11. 2026: "aby sme to vedeli
    zastaviť a ľudia si nevedia meniť power"); the evaluation keeps writing it."""
    value = request.data.get('power_locked') if isinstance(request.data, dict) else None
    if type(value) is not bool:
        return Response({'power_locked': 'bool'}, status=400)
    PlayerSettings.objects.update_or_create(pk=1, defaults={'power_locked': value})
    log.info('Power of players locked: %s', value)
    return Response({'power_locked': value})


@never_cache
@api_view(['PATCH'])
@permission_classes([IsSuperuser])
@throttle_classes([WriteThrottle])
def reviewer(request, player_id):
    """PATCH {reviewer?: bool, approved?: bool, evaluation_settings?: bool, violations_manager?: bool, inactive?:
    bool} – R4 (sees the sign-ups), approved (adds marches and sign-ups), /evaluation (the estimate and the
    variables) and its published required acclaim only (Gether 14. 10. 2026), and "Neaktívny" – hidden in the
    superadmin's list on /players, nothing else (Gether 20. 10. 2026)."""
    player = get_object_or_404(Player, pk=player_id)
    body = request.data if isinstance(request.data, dict) else {}
    fields = {
        'reviewer': 'kvk_reviewer',
        'approved': 'approved',
        'evaluation_settings': 'evaluation_settings',
        # the yellow cards on /violations (Gether 18. 11. 2026)
        'violations_manager': 'violations_manager',
        'inactive': 'inactive',
    }
    changes = {name: body[name] for name in fields if name in body}
    if not changes:
        return Response({'detail': 'reviewer, approved, evaluation_settings, violations_manager or inactive'}, status=400)
    was_approved = player.approved
    for name, value in changes.items():
        if type(value) is not bool:
            return Response({name: 'bool'}, status=400)
        setattr(player, fields[name], value)
    # a newly approved player gets a bot DM that they can start (newcomers.send_welcomes)
    player.save(update_fields=[fields[name] for name in changes] + player.approval_changed(was_approved))
    log.info('Player %s: %s', player.pk, changes)
    return Response({'id': player.pk, **{name: getattr(player, field) for name, field in fields.items()}})
