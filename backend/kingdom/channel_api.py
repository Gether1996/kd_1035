"""The superadmin's reminders in the Discord channel, set like the players' own (/pripomienky → Kanál, Gether
29. 10. 2026: "notifikácie nastaviteľné podobne ako pre hráča … do channelu s @everyone, napr. 10 min pred eventom").

They are the event's own channel reminders (`KingdomEvent.reminders` + `notify_discord`, sent through the webhook by
the worker), so the admin and the calendar's editor show the same times. GET /api/events/channel/ lists the active
events, PUT /api/events/channel/<id>/ {offsets, everyone?} sets the times (and switches the channel on), PATCH
{everyone} only the @everyone ping, DELETE switches the channel off (the times stay for the admin). POST
/api/events/channel/<id>/preview/ sends the superadmin the next run's channel message as a private DM first, without
any ping (critic 2. 11. 2026: a typo in an @everyone message cannot be unsent). Superusers only.
"""

import logging

from django.conf import settings
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.views.decorators.cache import never_cache
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle

from accounts import discord_bot
from accounts.reminder_views import event_data, next_start
from accounts.serializers import Minutes, OffsetsSerializer
from config import site

from . import discord, events
from .manage_api import IsSuperuser
from .models import MAX_OFFERED_REMINDERS, REMINDER_CHOICES, KingdomEvent, lead_order

log = logging.getLogger(__name__)

OFFERED = [minutes for minutes, _ in REMINDER_CHOICES]
PREVIEW_PREFIX = {'sk': 'Ukážka: ', 'cs': 'Ukázka: ', 'en': 'Preview: '}


class PreviewThrottle(UserRateThrottle):
    """The preview DM button: 6 a minute, with its own history (scope)."""

    scope = 'event_test'
    rate = '6/minute'


class ChannelOffsetsSerializer(OffsetsSerializer):
    """As many times as the event itself may have (the admin and the calendar's editor) – one more than a player."""

    offsets = serializers.ListField(child=Minutes(), min_length=1, max_length=MAX_OFFERED_REMINDERS)


class EveryoneSerializer(serializers.Serializer):
    everyone = serializers.BooleanField()


def channel_offsets(event: KingdomEvent) -> list | None:
    """The times the channel is reminded of, largest first; None = the event posts nothing in the channel."""
    if not event.notify_discord or not event.reminders:
        return None
    return sorted(set(event.reminders), key=lead_order, reverse=True)


def channel_data(event: KingdomEvent, now) -> dict:
    return {
        **event_data(event, channel_offsets(event), next_start(event, now), now),
        'offered': OFFERED,
        'everyone': event.mention_everyone,
        'used': event.channel_used,
    }


@never_cache
@api_view(['GET'])
@permission_classes([IsSuperuser])
def channel(request):
    """Every active event (also one hidden on the web), soonest first, irregular ones without a date after them."""
    now = timezone.now()
    starts = [(next_start(event, now), event) for event in KingdomEvent.objects.filter(is_active=True)]
    planned = sorted((pair for pair in starts if pair[0]), key=lambda pair: pair[0])
    waiting = sorted((pair for pair in starts if not pair[0] and pair[1].irregular), key=lambda pair: pair[1].name_sk)
    return Response(
        {
            # without the webhook nothing is planned – the page says so
            'webhook': bool(settings.DISCORD_WEBHOOK_URL),
            'events': [channel_data(event, now) for _, event in planned + waiting],
        }
    )


@never_cache
@api_view(['PUT', 'PATCH', 'DELETE'])
@permission_classes([IsSuperuser])
def channel_event(request, pk):
    event = get_object_or_404(KingdomEvent.objects.filter(is_active=True), pk=pk)
    before = (event.notify_discord, list(event.reminders or []))
    # only what this request changes: switched on and @everyone taken off right after it, both must hold
    changed = {'channel_used', 'updated_at'}
    if request.method == 'DELETE':
        event.notify_discord = False
        changed.add('notify_discord')
    elif request.method == 'PATCH':
        data = EveryoneSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        event.mention_everyone = data.validated_data['everyone']
        changed.add('mention_everyone')
    else:
        data = ChannelOffsetsSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        event.reminders = data.validated_data['offsets']
        event.notify_discord = True
        changed |= {'reminders', 'notify_discord'}
        if 'everyone' in request.data:
            everyone = EveryoneSerializer(data=request.data)
            everyone.is_valid(raise_exception=True)
            event.mention_everyone = everyone.validated_data['everyone']
            changed.add('mention_everyone')
    event.channel_used = True
    event.save(update_fields=changed)
    # new times or the channel on/off: the planned rows follow; @everyone is read when a message is sent
    if (event.notify_discord, list(event.reminders or [])) != before:
        events.replan(event)
    if request.method == 'DELETE':
        return Response(status=204)
    return Response(channel_data(event, timezone.now()))


def preview_message(event: KingdomEvent, start) -> dict:
    """The channel message of the run as a DM: the same line (discord.channel_line), led by "Ukážka:" in the channel's
    language, without username, avatar or any mention."""
    offsets = channel_offsets(event)
    # the reminder sent closest to the start; the offset only moves the embed's timestamp
    # sent now: "o …" in the text counts from now, like the Začiatok field
    row = events.notification_for(event, start, offsets[-1] if offsets else 0, at=timezone.now())
    prefix = site.pick(PREVIEW_PREFIX, site.default_lang())
    return {'content': f'{prefix}{discord.channel_line(row)}'[: discord.MAX_CONTENT], 'allowed_mentions': {'parse': []}}


@never_cache
@api_view(['POST'])
@permission_classes([IsSuperuser])
@throttle_classes([PreviewThrottle])
def preview(request, pk):
    """Sends the superadmin the event's next channel message privately. Nothing is stored. {ok: true}, else
    {reason}: no_date 400 (irregular without a date), no_discord 400 (signed in by password), bot_off 503,
    blocked / unavailable 502 (Discord refused or does not answer)."""
    event = get_object_or_404(KingdomEvent.objects.filter(is_active=True), pk=pk)
    # the same run the Kanál list shows
    start = next_start(event, timezone.now())
    if not start:
        return Response({'reason': 'no_date'}, status=400)
    player = getattr(request.user, 'player', None)
    discord_id = player.discord_id if player else None
    if not discord_id:
        return Response({'reason': 'no_discord'}, status=400)
    if not discord_bot.enabled():
        return Response({'reason': 'bot_off'}, status=503)
    try:
        discord_bot.send_dm(discord_id, preview_message(event, start))
    except discord_bot.BotError as exc:
        log.warning('Channel preview of event %s failed: %s', event.pk, exc)
        return Response({'reason': 'blocked' if exc.blocked else 'unavailable'}, status=502)
    return Response({'ok': True})
