from decimal import Decimal

from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from config import site
from kingdom.models import is_reminder_minutes, lead_order

from . import evaluation_history
from .models import MAX_PLAYER_REMINDERS, Player, PlayerEvaluation, PlayerSettings
from .names import tidy_name


def only_site_lang(value: str) -> str:
    """A language of this kingdom's website (Czech on KD 1035, English on an English one) – not just any choice."""
    if value not in site.langs():
        raise serializers.ValidationError('unknown_lang', code='invalid_choice')
    return value


class OnlyChanged:
    """Saves only the fields the request names (and `also`, set by the caller) – a second request at the same moment, or
    the superadmin approving the player, is not overwritten with the row as this one read it."""

    def update(self, instance, validated_data, also=()):
        for field, value in validated_data.items():
            setattr(instance, field, value)
        instance.save(update_fields=[*validated_data, *also])
        return instance


class ProfileSerializer(OnlyChanged, serializers.ModelSerializer):
    """What the player edits on /account: the language SK/CZ, the in-game name (whitespace trimmed; required since 11. 10. 2026 (Gether) –
    it can be changed, not cleared) and the current power in millions, null = not written down. The power is the one of
    the KvK evaluation (Gether 14. 10. 2026: "aktuálna power, to isté ako vo vyhodnocovaní") – the superadmin may
    have written it down already."""

    power = serializers.DecimalField(
        max_digits=6,
        decimal_places=1,
        min_value=Decimal('0'),
        max_value=Decimal('9999.9'),
        allow_null=True,
        required=False,
        write_only=True,
    )

    class Meta:
        model = Player
        # lang: the language of the website and of the bot's messages the player picked (Gether 17. 10. 2026)
        # vip, kill_points, highest_acclaim: the account overview (Gether 10. and 11. 11. 2026), null = not written down
        fields = ['ingame_name', 'power', 'lang', 'vip', 'kill_points', 'highest_acclaim']
        extra_kwargs = {'ingame_name': {'allow_blank': False}}

    def validate_power(self, value):
        # the global lock (Gether 18. 11. 2026): the same value again passes, the superadmin always may
        request = self.context.get('request')
        if PlayerSettings.power_is_locked() and not (request and request.user.is_superuser):
            before = PlayerEvaluation.objects.filter(player=self.instance).values_list('power', flat=True).first()
            if value != before:
                raise serializers.ValidationError('power_locked', code='power_locked')
        return value

    def validate_lang(self, value):
        return only_site_lang(value)

    def validate_ingame_name(self, value):
        # a player without Discord signs in with it (local_auth.py): it stays unique among all players
        if self.instance is not None and self.instance.local:
            from .local_auth import NAME_MAX, clean_name, name_taken

            value = clean_name(value)
            if not 2 <= len(value) <= NAME_MAX:
                raise serializers.ValidationError('name', code='name')
            if name_taken(value, exclude=self.instance):
                raise serializers.ValidationError('name_taken', code='name_taken')
            return value
        value = tidy_name(value)
        if not value:
            raise serializers.ValidationError('blank', code='blank')
        return value

    def update(self, instance, validated_data):
        also = []
        if instance.local and 'ingame_name' in validated_data:
            from .local_auth import login_key

            instance.login = login_key(validated_data['ingame_name'])
            also.append('login')
        # the date on the overview: the game's numbers were written down (the same values again too – the player
        # checked them)
        if {'power', 'vip', 'kill_points', 'highest_acclaim'} & set(validated_data):
            instance.stats_updated_at = timezone.now()
            also.append('stats_updated_at')
        with transaction.atomic():
            if 'power' in validated_data:
                power = validated_data.pop('power')
                before = PlayerEvaluation.objects.filter(player=instance).values_list('power', flat=True).first()
                PlayerEvaluation.objects.update_or_create(player=instance, defaults={'power': power})
                # the player's own power in the history too (the privacy page promises every change of it; since
                # v1.42 it multiplies the required acclaim) – the same value again writes nothing
                evaluation_history.record_changed(self.context['request'].user, instance, {'power': before}, {'power': power})
            return super().update(instance, validated_data, also)


class Minutes(serializers.IntegerField):
    """Whole minutes 0–10080 or EVENING_BEFORE as a JSON number only – no "10", 10.0 or true."""

    default_error_messages = {'range': 'Minúty od 0 do 7 dní alebo deň vopred o 18:00.'}

    def to_internal_value(self, data):
        if type(data) is not int:
            self.fail('invalid')
        if not is_reminder_minutes(data):
            self.fail('range')
        return data


class OffsetsSerializer(serializers.Serializer):
    """PUT /api/me/reminders/<event>/: any times the player wants (also their own, not only the offered ones)."""

    offsets = serializers.ListField(
        child=Minutes(),
        min_length=1,
        max_length=MAX_PLAYER_REMINDERS,
    )

    # the times the page knew before the change: what another tab or device set meanwhile stays
    was = serializers.ListField(child=Minutes(), max_length=MAX_PLAYER_REMINDERS, required=False)

    def validate_offsets(self, value):
        return sorted(set(value), key=lead_order, reverse=True)

    def merged(self, saved: list) -> list:
        """The saved times with only this change made; more than allowed = 400"""
        sent, was = self.validated_data['offsets'], self.validated_data.get('was')
        if was is None:
            return sent
        gone, added = set(was) - set(sent), set(sent) - set(was)
        times = self.validate_offsets((set(saved) - gone) | added) or sent
        if len(times) > MAX_PLAYER_REMINDERS:
            # the page shows the saved ones then
            raise serializers.ValidationError({'offsets': 'limit', 'saved': saved})
        return times


class ReminderSettingsSerializer(OnlyChanged, serializers.ModelSerializer):
    """PATCH /api/me/reminders/: Discord DMs on/off and the language of the messages."""

    discord = serializers.BooleanField(source='remind_discord', required=False)

    class Meta:
        model = Player
        fields = ['discord', 'lang']

    def validate_lang(self, value):
        return only_site_lang(value)
