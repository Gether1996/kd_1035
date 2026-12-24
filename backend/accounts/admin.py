from django import forms
from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from django.contrib.auth.models import User
from django.utils.html import format_html

from kingdom.models import REMINDER_CHOICES
from kingdom.permissions import SuperuserOnlyAdmin

from .evaluation_admin import PrettyJSONField
from .local_auth import NAME_MAX, clean_name, login_key, name_taken
from .models import (
    MAX_VIOLATION_LEVELS,
    Alarm,
    EvaluationChange,
    EventNote,
    EventReminder,
    HallArchive,
    HallArchiveEntry,
    KvkSignup,
    MarchNotice,
    Player,
    PlayerSettings,
    SentReminder,
    Violation,
    ViolationSettings,
)
from .reminders import duration
from .violations import LevelSerializer, RulesSerializer

# 'pri začiatku', 'deň vopred o 18:00'… – other times as '1 deň 6 h'
REMINDER_LABELS = dict(REMINDER_CHOICES)


class NamelessHistory:
    """Admin mixin of the rows that carry a player's name ("Nelly · MGE", a note, an archived hall): no admin history. An entry
    outlives its row, so Player.delete_account could not find it any more – and the privacy page promises nothing is
    left."""

    def log_addition(self, request, obj, message):
        pass

    def log_change(self, request, obj, message):
        pass

    def log_deletions(self, request, queryset):
        pass


class PlayerForm(forms.ModelForm):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # the page tells which name it was opened with (clean_ingame_name)
        self.fields['ingame_name'].show_hidden_initial = True

    def clean_ingame_name(self):
        """A player without Discord signs in with it – the same rules as on /account (ProfileSerializer). Checked only when
        it changes: a Discord player may have taken the same name later, the other switches still save."""
        if self.add_initial_prefix('ingame_name') in self.data and 'ingame_name' not in self.changed_data:
            return self.instance.ingame_name  # the player may have changed it while the page was open
        name = self.cleaned_data['ingame_name']
        if not self.instance.local:
            return name
        name = clean_name(name)
        if name and login_key(name) == login_key(self.instance.ingame_name):
            return name
        if not 2 <= len(name) <= NAME_MAX:
            raise forms.ValidationError(f'Hráč bez Discordu sa menom prihlasuje – 2 až {NAME_MAX} znakov.')
        if name_taken(name, exclude=self.instance):
            raise forms.ValidationError('Toto meno v hre už má iný hráč.')
        return name


@admin.register(Player)
class PlayerAdmin(SuperuserOnlyAdmin, admin.ModelAdmin):
    """Players appear by signing in with Discord (their Discord data is refreshed on every sign-in) or by signing up
    without Discord (`login`, local_auth.py). Only the in-game name (typed by the player), the KvK reviewer flag and
    the approval (marches, KvK sign-ups) can be changed here."""

    form = PlayerForm
    list_display = [
        'thumbnail', 'name', 'ingame_name', 'approved', 'kvk_reviewer', 'evaluation_settings', 'discord_id', 'created_at',
        'last_login',
    ]
    list_display_links = ['name']
    list_filter = ['approved', 'kvk_reviewer', 'evaluation_settings', 'inactive']
    list_select_related = ['user']
    search_fields = ['username', 'global_name', 'ingame_name', 'discord_id']
    fields = [
        'thumbnail',
        'global_name',
        'username',
        'ingame_name',
        'vip',
        'kill_points',
        'highest_acclaim',
        'stats_updated_at',
        'approved',
        'kvk_reviewer',
        'evaluation_settings',
        'violations_manager',
        'inactive',
        'terms_version',
        'terms_accepted_at',
        'discord_id',
        'login',
        'avatar',
        'remind_discord',
        'lang',
        'user',
        'created_at',
        'last_login',
    ]
    readonly_fields = [
        f
        for f in fields
        if f not in ('ingame_name', 'approved', 'kvk_reviewer', 'evaluation_settings', 'violations_manager', 'inactive')
    ]

    def has_add_permission(self, request):
        return False

    @admin.display(description='')
    def thumbnail(self, obj):
        return format_html(
            '<img src="{}" alt="" width="32" height="32" style="display:block;border-radius:50%">', obj.avatar_url
        )

    @admin.display(description='meno', ordering='global_name')
    def name(self, obj):
        return obj.name

    @admin.display(description='posledné prihlásenie', ordering='user__last_login')
    def last_login(self, obj):
        return obj.user.last_login

    def save_model(self, request, obj, form, change):
        # approved here like in the Hráči list on /account: the player gets the bot DM (newcomers.send_welcomes)
        was_approved = Player.objects.filter(pk=obj.pk).values_list('approved', flat=True).first()
        if was_approved is not None:
            obj.approval_changed(was_approved)
        if obj.local:
            obj.login = login_key(obj.ingame_name)  # a player without Discord signs in with the in-game name
        super().save_model(request, obj, form, change)

    # deleting a player removes the whole site account (the user), not just its Discord profile, and the admin
    # history about it – including the deletion entry the admin has just logged with the player's name
    def delete_model(self, request, obj):
        obj.delete_account()

    def delete_queryset(self, request, queryset):
        for player in queryset.select_related('user'):
            player.delete_account()



@admin.register(SentReminder)
class SentReminderAdmin(NamelessHistory, SuperuserOnlyAdmin, admin.ModelAdmin):
    """What the worker sent in the last 30 days and why a delivery failed (DMs closed, bot not on the server…)."""

    list_display = ['sent_at', 'player_name', 'event', 'occurrence', 'offset', 'channel', 'ok', 'error']
    list_filter = ['ok', 'channel', 'event']
    list_select_related = ['player', 'event']
    search_fields = ['player__username', 'player__global_name', 'player__ingame_name', 'event__name_sk']
    date_hierarchy = 'sent_at'

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    @admin.display(description='hráč', ordering='player__global_name')
    def player_name(self, obj):
        return obj.player.ingame_name or obj.player.name

@admin.register(MarchNotice)
class MarchNoticeAdmin(NamelessHistory, SuperuserOnlyAdmin, admin.ModelAdmin):
    """The notices about wrong pairs and formations sent from the preview on /account or /marches (30 days)."""

    list_display = ['created_at', 'player_name', 'state', 'sent_at', 'error']
    list_filter = ['state']
    list_select_related = ['player']
    search_fields = ['player__username', 'player__global_name', 'player__ingame_name']
    readonly_fields = ['player', 'fingerprint', 'text', 'state', 'error', 'created_by', 'created_at', 'claimed_at', 'sent_at']

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    @admin.display(description='hráč', ordering='player__global_name')
    def player_name(self, obj):
        return obj.player.ingame_name or obj.player.name


admin.site.unregister(User)


@admin.register(User)
class PlayerUserAdmin(UserAdmin):
    """Django's users with the in-game name the player typed on /account (Discord accounts are discord_<id>)."""

    list_display = ['username', 'first_name', 'ingame_name', 'email', 'is_staff']
    list_select_related = ['player']
    search_fields = [*UserAdmin.search_fields, 'player__ingame_name']

    @admin.display(description='meno v hre', ordering='player__ingame_name')
    def ingame_name(self, obj):
        player = getattr(obj, 'player', None)
        return (player and player.ingame_name) or '—'

    # a player's user goes like the player in PlayerAdmin – with the admin history ("discord_<ID>")
    def delete_model(self, request, obj):
        player = getattr(obj, 'player', None)
        if player:
            player.delete_account()
        else:
            super().delete_model(request, obj)

    def delete_queryset(self, request, queryset):
        for user in queryset.select_related('player'):
            self.delete_model(request, user)


@admin.register(EventReminder)
class EventReminderAdmin(NamelessHistory, SuperuserOnlyAdmin, admin.ModelAdmin):
    """Who picked which event on the website – read only, players change it themselves on /reminders."""

    list_display = ['player_name', 'ingame_name', 'event', 'times', 'updated_at']
    list_filter = ['event']
    list_select_related = ['player', 'event']
    search_fields = ['player__username', 'player__global_name', 'player__ingame_name', 'event__name_sk']
    fields = ['player', 'event', 'times', 'created_at', 'updated_at']
    readonly_fields = fields

    def has_add_permission(self, request):
        return False

    # delete stays allowed (superuser): deleting a player or an event in the admin cascades to these rows, and the
    # admin refuses a delete that would remove objects the user may not delete
    def has_change_permission(self, request, obj=None):
        return False

    @admin.display(description='hráč', ordering='player__global_name')
    def player_name(self, obj):
        return obj.player.name

    @admin.display(description='meno v hre', ordering='player__ingame_name')
    def ingame_name(self, obj):
        return obj.player.ingame_name or '—'

    @admin.display(description='pripomenúť pred začiatkom')
    def times(self, obj):
        return ', '.join(REMINDER_LABELS.get(minutes) or duration(minutes, 'sk') for minutes in obj.offsets)


@admin.register(Violation)
class ViolationAdmin(NamelessHistory, SuperuserOnlyAdmin, admin.ModelAdmin):
    """Yellow cards (/violations) – the page counts their levels; here only to look them up or delete one."""

    list_display = ['day', 'player', 'reason', 'added_by', 'created_at']
    list_select_related = ['player', 'added_by']
    search_fields = ['player__username', 'player__global_name', 'player__ingame_name', 'reason']
    fields = ['player', 'day', 'reason', 'added_by', 'created_at']
    readonly_fields = fields

    def has_add_permission(self, request):
        return False


class ViolationSettingsForm(forms.ModelForm):
    levels = PrettyJSONField(
        label='striky (JSON)',
        widget=forms.Textarea(attrs={'rows': 20, 'cols': 80, 'style': 'font-family: monospace'}),
        help_text='Pohodlnejšie na /violations → Správa. [{"name": "Strike 1", "penalty": "text", "days": 7}, …]',
    )

    class Meta:
        model = ViolationSettings
        fields = ['reset_days', 'keep_days', 'description', 'levels']

    def clean_levels(self):
        # the API's own check: a wrong value here took the page down for everyone
        levels = self.cleaned_data['levels']
        form = LevelSerializer(data=levels, many=True, min_length=1, max_length=MAX_VIOLATION_LEVELS)
        if not form.is_valid():
            raise forms.ValidationError(
                f'Zoznam 1 až {MAX_VIOLATION_LEVELS} strikov, každý má name (text), penalty (text) a days (počet dní).'
            )
        return [dict(level) for level in form.validated_data]

    def clean(self):
        data = super().clean()
        # keeping violations for a shorter time than the penalties run would end a strike early
        rules = RulesSerializer(data=data)
        if data.get('levels') and not rules.is_valid() and 'keep_days' in rules.errors:
            self.add_error('keep_days', 'Musí byť aspoň najdlhší trest + dni do vynulovania (a najmenej 30).')
        return data


@admin.register(ViolationSettings)
class ViolationSettingsAdmin(SuperuserOnlyAdmin, admin.ModelAdmin):
    form = ViolationSettingsForm
    fields = ['reset_days', 'keep_days', 'description', 'levels']

    def has_add_permission(self, request):
        return not ViolationSettings.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(EventNote)
class EventNoteAdmin(NamelessHistory, SuperuserOnlyAdmin, admin.ModelAdmin):
    """The superadmin's notes to events (also written in the calendar's event dialog)."""

    list_display = ['event', 'run_start', '__str__', 'updated_at']
    list_filter = ['event']
    list_select_related = ['event']
    search_fields = ['text']
    fields = ['event', 'run_start', 'text', 'author', 'created_at', 'updated_at']
    readonly_fields = ['author', 'created_at', 'updated_at']

    def save_model(self, request, obj, form, change):
        if not change:
            obj.author = request.user
        super().save_model(request, obj, form, change)


@admin.register(Alarm)
class AlarmAdmin(NamelessHistory, SuperuserOnlyAdmin, admin.ModelAdmin):
    """Players' one-off alarms – read only, for a failed delivery; sent ones are deleted a day later."""

    list_display = ['remind_at', 'player_name', 'note', 'target_at', 'sent_at', 'ok', 'error']
    list_filter = ['ok']
    list_select_related = ['player']
    search_fields = ['player__username', 'player__global_name', 'player__ingame_name']
    fields = ['player', 'note', 'target_at', 'remind_at', 'created_at', 'sent_at', 'ok', 'error']
    readonly_fields = fields

    def has_add_permission(self, request):
        return False

    # delete stays allowed, as for the reminders (cascades from a deleted player)
    def has_change_permission(self, request, obj=None):
        return False

    @admin.display(description='hráč', ordering='player__global_name')
    def player_name(self, obj):
        return obj.player.ingame_name or obj.player.name


@admin.register(PlayerSettings)
class PlayerSettingsAdmin(SuperuserOnlyAdmin, admin.ModelAdmin):
    """Auto-approve of new players – normally switched in the Hráči list on /account; one row."""

    fields = ['auto_approve']

    def has_add_permission(self, request):
        return super().has_add_permission(request) and not PlayerSettings.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(KvkSignup)
class KvkSignupAdmin(NamelessHistory, SuperuserOnlyAdmin, admin.ModelAdmin):
    """Sign-ups read only (screenshots are on /kvk) – delete stays allowed for the cascades."""

    list_display = ['player_name', 'role', 'kind', 'primary', 'secondary', 'updated_at']
    list_filter = ['role']
    list_select_related = ['player']
    fields = [
        'player',
        'role',
        'kind',
        'primary',
        'secondary',
        'attack',
        'defense',
        'health',
        'damage',
        'gold',
        'blue',
        'white',
        'note',
        'budget',
        'online',
        'created_at',
        'updated_at',
    ]
    readonly_fields = fields

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    @admin.display(description='hráč', ordering='player__ingame_name')
    def player_name(self, obj):
        return obj.player.ingame_name or obj.player.name


# the variables of /evaluation (registered there)
from . import evaluation_admin  # noqa: E402, F401


@admin.register(EvaluationChange)
class EvaluationChangeAdmin(SuperuserOnlyAdmin, admin.ModelAdmin):
    """The history of the KvK evaluation, read only (Gether 24. 10. 2026) – the same list as on /evaluation."""

    list_display = ['created_at', 'author', 'kind', 'player']
    list_filter = ['kind']
    list_select_related = ['author', 'player']
    fields = ['created_at', 'author', 'kind', 'player', 'changes', 'truncated']
    readonly_fields = fields

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False


class HallArchiveEntryInline(admin.TabularInline):
    model = HallArchiveEntry
    extra = 0
    fields = ['category', 'place', 'name', 'count', 'note_sk', 'note_cs']


@admin.register(HallArchive)
class HallArchiveAdmin(NamelessHistory, SuperuserOnlyAdmin, admin.ModelAdmin):
    """Sieň legiend – the archived halls (made on /hall-of-fame?tab=edit); names can be fixed here."""

    list_display = ['label', 'created_at']
    inlines = [HallArchiveEntryInline]

    def has_add_permission(self, request):
        return False
