from django.conf import settings
from django.core.exceptions import NON_FIELD_ERRORS, ValidationError
from django.core.validators import RegexValidator
from django.db import models
from django.utils import timezone

discord_id_validator = RegexValidator(r'^[0-9]{5,24}$', 'Iba číslice (Developer Mode → pravý klik → Copy ID).')
TWIN_EVENT_ERROR = 'Aktívny event s rovnakým názvom a prvým začiatkom už existuje – zmeň názov alebo čas.'

# the looks of the website (docs/dizajny.md), the first is the default
DESIGNS = ['dusk', 'fjord', 'oasis', 'jade', 'siege', 'throne', 'moonlit', 'wildwood', 'mist']

# Not minutes: 18:00 in Bratislava on the day before the start (Gether, 10. 10. 2026). Game events start at 00:00 UTC,
# so a fixed offset would ping at night – this one is 7 h before in winter and 8 h in summer. It sits among the minutes
# of every reminder list and is turned into a send time per occurrence by events.send_time().
EVENING_BEFORE = -18 * 60

# minutes before the start → label in the admin; the times offered first for the channel (any other may be typed in,
# Gether 29. 10. 2026: "napríklad 10 min pred eventom")
REMINDER_CHOICES = [
    (1440, '1 deň'),
    (EVENING_BEFORE, 'deň vopred o 18:00'),
    (180, '3 h'),
    (60, '1 h'),
    (30, '30 min'),
    (15, '15 min'),
    (0, 'pri začiatku'),
]


def default_reminders():
    return [EVENING_BEFORE]


def validate_reminders(value):
    # the same rule as the times offered to players: whole minutes up to a week, or the evening before
    if not is_minutes_list(value) or len(value) > MAX_OFFERED_REMINDERS:
        raise ValidationError(
            'Najviac %(count)s rôznych čísel od 0 do %(max)s (minúty) alebo %(evening)s (deň vopred o 18:00).',
            params={'count': MAX_OFFERED_REMINDERS, 'max': MAX_REMINDER_MINUTES, 'evening': EVENING_BEFORE},
        )


# personal reminders (accounts app): at most a week before the start
MAX_REMINDER_MINUTES = 7 * 24 * 60
MAX_OFFERED_REMINDERS = 6


def default_player_reminders():
    return [EVENING_BEFORE, 180]


# the dates an event may have
FIRST_YEAR, LAST_YEAR = 2000, 2100
# a year; no event of the game is longer
MAX_DURATION_MINUTES = 365 * 24 * 60
# the longest cycle of an event
MAX_REPEAT_DAYS = 3650


def is_reminder_minutes(value) -> bool:
    """Whole minutes 0–10080 or EVENING_BEFORE (bool is an int in Python, so it is checked by type)."""
    return type(value) is int and (0 <= value <= MAX_REMINDER_MINUTES or value == EVENING_BEFORE)


def lead_order(minutes: int) -> int:
    """Sort key of reminder times: EVENING_BEFORE goes where it falls for a game event (00:00 UTC), 7–8 h."""
    return 7 * 60 + 30 if minutes == EVENING_BEFORE else minutes


def is_minutes_list(value) -> bool:
    """A list of unique reminder times (is_reminder_minutes)."""
    return isinstance(value, list) and all(map(is_reminder_minutes, value)) and len(set(value)) == len(value)


def validate_player_reminders(value):
    if not is_minutes_list(value) or len(value) > MAX_OFFERED_REMINDERS:
        raise ValidationError(
            'Najviac %(count)s rôznych čísel od 0 do %(max)s (minúty) alebo %(evening)s (deň vopred o 18:00).',
            params={'count': MAX_OFFERED_REMINDERS, 'max': MAX_REMINDER_MINUTES, 'evening': EVENING_BEFORE},
        )


# the help of the English fields: only kingdoms whose website speaks English show them (docs/multi-kd-plan.md)
ONLY_EN = 'Len pre anglický web iného KD. Prázdne = slovenský text.'


class Alliance(models.Model):
    """Only stable facts – Rise of Kingdoms has no API, so live stats (power, members…) would go stale."""

    # empty: the web shows the name alone (a kingdom set up before its alliance tag is known)
    tag = models.CharField('tag', max_length=8, blank=True)
    name = models.CharField('názov', max_length=64)
    order = models.PositiveSmallIntegerField('poradie', default=0)
    is_active = models.BooleanField('zobraziť na webe', default=True)
    updated_at = models.DateTimeField('upravené', auto_now=True)

    class Meta:
        ordering = ['order', 'id']
        verbose_name = 'aliancia'
        verbose_name_plural = 'aliancie'

    def __str__(self):
        return f'[{self.tag}] {self.name}' if self.tag else self.name


class Officer(models.Model):
    """Leadership shown on the alliance card (leader, chancellor, R4…) with an optional Discord contact."""

    alliance = models.ForeignKey(Alliance, on_delete=models.CASCADE, related_name='officers', verbose_name='aliancia')
    name = models.CharField('meno v hre', max_length=64)
    title_sk = models.CharField('funkcia (SK)', max_length=48, help_text='napr. Vodca, Kancelár, R4')
    title_cs = models.CharField('funkce (CZ)', max_length=48, help_text='např. Vůdce, Kancléř, R4')
    # what newcomers should message this officer about; empty = the card shows only the title
    focus_sk = models.CharField(
        'na čo sa obrátiť (SK)', max_length=60, blank=True, help_text='napr. Migrácia, KvK, návody – prázdne = nezobrazí sa'
    )
    focus_cs = models.CharField(
        'na čo sa obrátiť (CZ)', max_length=60, blank=True, help_text='např. Migrace, KvK, návody – prázdné = SK text'
    )
    title_en = models.CharField('funkcia (EN)', max_length=48, blank=True, help_text=ONLY_EN)
    focus_en = models.CharField('na čo sa obrátiť (EN)', max_length=60, blank=True, help_text=ONLY_EN)
    discord_id = models.CharField(
        'Discord User ID',
        max_length=24,
        blank=True,
        help_text='Číslo z Discordu (Developer Mode → pravý klik na profil → Copy User ID). Tlačidlo potom otvorí profil.',
    )
    discord_username = models.CharField(
        'Discord meno', max_length=40, blank=True, help_text='Bez ID tlačidlo skopíruje toto meno.'
    )
    order = models.PositiveSmallIntegerField('poradie', default=0)

    class Meta:
        ordering = ['order', 'id']
        verbose_name = 'člen vedenia'
        verbose_name_plural = 'vedenie'

    def __str__(self):
        return f'{self.title_sk}: {self.name}'


class SocialLink(models.Model):
    class Platform(models.TextChoices):
        DISCORD = 'discord', 'Discord'
        FACEBOOK = 'facebook', 'Facebook'

    platform = models.CharField('platforma', max_length=16, choices=Platform.choices, unique=True)
    url = models.URLField('odkaz')
    is_active = models.BooleanField('zobraziť na webe', default=True)

    class Meta:
        ordering = ['platform']
        verbose_name = 'odkaz'
        verbose_name_plural = 'odkazy (Discord, Facebook)'

    def __str__(self):
        return self.get_platform_display()


# characters of an event's own text after its times are filled in
MAX_MESSAGE = 1800
# the guides an event may link to; one moved to another category later keeps the events it has
LINKABLE_GUIDES = models.Q(category='eventy') | models.Q(kingdom_events__isnull=False)


class KingdomEvent(models.Model):
    """A one-off or repeating kingdom event; the worker turns it into EventNotification reminders (events.py).

    Active events shown on the web can also be picked by players for personal reminders (accounts.EventReminder).
    """

    class TimeBasis(models.TextChoices):
        UTC = 'utc', 'UTC – herný čas (u nás sa v lete/zime posunie o hodinu)'
        LOCAL = 'local', 'Europe/Bratislava (u nás rovnaká hodina celý rok)'

    name_sk = models.CharField('názov (SK)', max_length=80, help_text='Nadpis správy na Discorde.')
    name_cs = models.CharField(
        'název (CZ)', max_length=80, blank=True, help_text='Prázdne = použije sa slovenský názov.'
    )
    name_en = models.CharField('názov (EN)', max_length=80, blank=True, help_text=ONLY_EN)
    icon = models.CharField(
        'ikona',
        max_length=32,
        blank=True,
        help_text='Ikona v kalendári a v pripomienkach. Nový event ju dostane podľa názvu; bez ikony web ukáže '
        'monogram (prvé písmená názvu).',
    )
    message = models.TextField(
        'text na Discord',
        blank=True,
        max_length=3000,
        help_text='Jeden krátky riadok do kanála. Môžeš použiť {name} = názov, {start} = „piatok 13. novembra 2026 '
        'o 20:00“, {relative} = „o 2 h“ (od odoslania), {end} = čas konca „21:30“. Prázdne = „Názov začína … (o …).“',
    )
    starts_at = models.DateTimeField(
        'prvý začiatok', help_text='Čas v Európe/Bratislave. Ďalšie termíny sa počítajú od neho.'
    )
    duration_minutes = models.PositiveIntegerField('trvanie (min)', default=60, help_text='0 = bez konca.')
    repeat_days = models.PositiveSmallIntegerField(
        'opakovať každých (dní)', default=0, help_text='0 = jednorazovo, 1 = denne, 7 = týždenne, 14 = každé 2 týždne.'
    )
    until = models.DateField('opakovať do (vrátane)', null=True, blank=True, help_text='Prázdne = bez konca.')
    irregular = models.BooleanField(
        'nepravidelný',
        default=False,
        help_text='Event bez pevného cyklu (napr. Silk Road, Shadow Legion). Pred každým konaním nastav „prvý '
        'začiatok“ na nový termín – hráčom, ktorí si ho vybrali, prídu pripomienky. Kým ďalší termín nie je, hráči ho '
        'vidia ako „ďalší termín oznámime“ a môžu si ho vybrať vopred.',
    )
    time_basis = models.CharField(
        'čas sa drží v',
        max_length=8,
        choices=TimeBasis.choices,
        default=TimeBasis.UTC,
        help_text='Herné eventy idú podľa UTC: u nás v lete o 2 h neskôr, v zime o 1 h.',
    )
    reminders = models.JSONField(
        'pripomienky',
        default=default_reminders,
        blank=True,
        validators=[validate_reminders],
        help_text='Kedy pred začiatkom poslať správu na Discord. Pri herných eventoch (00:00 UTC) „deň vopred o 18:00“.',
    )
    mention_role_id = models.CharField(
        'ID roly (nepovinné)',
        max_length=24,
        blank=True,
        validators=[discord_id_validator],
        help_text='Discord Role ID len pre tento event. Prázdne = DISCORD_EVENT_ROLE_ID z .env.',
    )
    mention_role = models.BooleanField('označiť rolu', default=True)
    # the superadmin's channel reminders on /reminders (Gether 29. 10. 2026: "s @everyone značkou"); wins over the role
    mention_everyone = models.BooleanField(
        'označiť @everyone', default=False, help_text='Správa v kanáli označí všetkých (namiesto roly).'
    )
    # off until the superadmin picks the events for the channel (Gether 29. 10. 2026: "chcem nastaviť sám")
    notify_discord = models.BooleanField('posielať na Discord', default=False)
    # the channel tab suggests @everyone only for the first switch-on; later the superadmin's choice stays
    channel_used = models.BooleanField('kanál už bol zapnutý', default=False, editable=False)
    show_on_web = models.BooleanField(
        'zobraziť na webe',
        default=True,
        help_text='Hráči si ho môžu vybrať na webe v časti Pripomienky eventov.',
    )
    player_reminders = models.JSONField(
        'časy pre hráčov',
        default=default_player_reminders,
        blank=True,
        validators=[validate_player_reminders],
        help_text='Minúty pred začiatkom, ktoré hráčom ponúkneme na webe.',
    )
    guide = models.ForeignKey(
        'guides.Guide',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        limit_choices_to=LINKABLE_GUIDES,
        related_name='kingdom_events',
        verbose_name='návod',
        help_text='Návod z kategórie Eventy (nepovinné).',
    )
    is_active = models.BooleanField('aktívny', default=True, help_text='Neaktívny event neposiela pripomienky.')
    created_at = models.DateTimeField('vytvorené', auto_now_add=True)
    updated_at = models.DateTimeField('upravené', auto_now=True)

    class Meta:
        ordering = ['starts_at']
        verbose_name = 'event kráľovstva'
        verbose_name_plural = 'eventy kráľovstva'

    def __str__(self):
        return self.name_sk

    def save(self, *args, **kwargs):
        if self._state.adding and not self.icon:
            from .event_icons import guess

            self.icon = guess(self.name_sk)
        before = None
        if self.pk:
            before = KingdomEvent.objects.filter(pk=self.pk).first()
        super().save(*args, **kwargs)
        plan = ('starts_at', 'time_basis', 'repeat_days')
        if before and any(getattr(before, name) != getattr(self, name) for name in plan):
            from .events import move_types  # events.py imports this module

            move_types(self, before)
        run = ('starts_at', 'duration_minutes', 'irregular')
        if self.irregular and (not before or any(getattr(before, name) != getattr(self, name) for name in run)):
            # (only when it changed: a past date deleted in the admin does not come back with the next edit of the text)
            # every date an irregular event gets is remembered (Gether 7. 11. 2026) – kingdom/history.py
            from .history import record

            record(self, before and before.starts_at)

    def active_twins(self):
        """Other active events with the same name and first start – each would send every reminder again."""
        twins = KingdomEvent.objects.filter(is_active=True, name_sk=self.name_sk, starts_at=self.starts_at)
        return twins.exclude(pk=self.pk)

    def clean(self):
        from .events import render  # events.py imports this module

        errors = {}
        # a date at the edge of the calendar (year 9999 as "no end") would overflow in every calculation with it and take
        # the calendar and the reminders of all events down
        far = {
            name: 'Rok musí byť od 2000 do 2100.'
            for name in ('starts_at', 'until')
            if (day := getattr(self, name)) and not FIRST_YEAR <= day.year <= LAST_YEAR
        }
        if far:
            raise ValidationError(far)
        if self.until and self.starts_at and self.until < timezone.localdate(self.starts_at):
            errors['until'] = 'Dátum je pred prvým začiatkom.'
        if self.irregular and self.repeat_days:
            errors['repeat_days'] = 'Nepravidelný event nemá cyklus – nechaj 0 a pred každým konaním zmeň termín.'
        elif self.repeat_days > MAX_REPEAT_DAYS:
            # past the calendar of the computer (or the column) it would take the calendar and the worker down
            errors['repeat_days'] = 'Najviac 3 650 dní (10 rokov).'
        if self.duration_minutes > MAX_DURATION_MINUTES:
            # its end would leave the calendar of the computer and take the whole calendar page down
            errors['duration_minutes'] = 'Najviac rok (525 600 minút).'
        elif '{end}' in self.message and not self.duration_minutes:
            errors['message'] = 'Pri trvaní 0 nemá event koniec – odstráň {end} z textu.'
        elif self.starts_at:
            # the generated notification keeps the expanded text ({start} → <t:1760000000:F>)
            # Discord takes 2000 characters; the mention and the run's type come to it (discord.build_payload)
            limit = MAX_MESSAGE
            if len(render(self, self.starts_at)) > limit:
                errors['message'] = f'Po doplnení časov je text dlhší ako {limit} znakov – skráť ho.'
        # here and not in the admin form: the list's "aktívny" checkbox saves through another form
        if self.is_active and self.name_sk and self.starts_at and self.active_twins().exists():
            errors[NON_FIELD_ERRORS] = TWIN_EVENT_ERROR
        if errors:
            raise ValidationError(errors)


class EventVariant(models.Model):
    """A type of a repeating event – the same slot runs as different contests (20 GH: Training Day…). Leadership
    notes what the top reward takes, so players know how much to save; each run gets its type (EventRun)."""

    event = models.ForeignKey(KingdomEvent, on_delete=models.CASCADE, related_name='variants', verbose_name='event')
    name_sk = models.CharField('názov (SK)', max_length=80, help_text='Ako v hre, napr. Training Day.')
    name_cs = models.CharField(
        'název (CZ)', max_length=80, blank=True, help_text='Prázdne = použije sa slovenský názov.'
    )
    name_en = models.CharField('názov (EN)', max_length=80, blank=True, help_text=ONLY_EN)
    icon = models.CharField('ikona', max_length=32, blank=True, help_text='Prázdne = ikona eventu.')
    max_reward_sk = models.CharField(
        'max. odmena (SK)',
        max_length=200,
        blank=True,
        help_text='Čo treba na najvyššiu odmenu, napr. „8 100 minút speedov na tréning jednotiek“.',
    )
    max_reward_cs = models.CharField(
        'max. odměna (CZ)', max_length=200, blank=True, help_text='Prázdne = použije sa slovenský text.'
    )
    max_reward_en = models.CharField('max. odmena (EN)', max_length=200, blank=True, help_text=ONLY_EN)
    order = models.PositiveSmallIntegerField('poradie', default=0)

    class Meta:
        ordering = ['order', 'name_sk']
        verbose_name = 'typ eventu'
        verbose_name_plural = 'typy eventu'
        constraints = [models.UniqueConstraint(fields=['event', 'name_sk'], name='one_variant_name_per_event')]

    def __str__(self):
        return self.name_sk

    def save(self, *args, **kwargs):
        if self._state.adding and not self.icon:
            from .event_icons import guess

            self.icon = guess(self.name_sk)
        super().save(*args, **kwargs)


class EventRun(models.Model):
    """Which type (EventVariant) one run of a repeating event is – set by leadership once the game shows it."""

    event = models.ForeignKey(KingdomEvent, on_delete=models.CASCADE, related_name='runs', verbose_name='event')
    start = models.DateTimeField('termín', help_text='Začiatok behu (ako v kalendári).')
    variant = models.ForeignKey(EventVariant, on_delete=models.CASCADE, related_name='runs', verbose_name='typ')

    class Meta:
        ordering = ['-start']
        verbose_name = 'typ termínu'
        verbose_name_plural = 'typy termínov'
        constraints = [models.UniqueConstraint(fields=['event', 'start'], name='one_type_per_run')]

    def __str__(self):
        return f'{self.event} {timezone.localtime(self.start):%d. %m. %Y} – {self.variant}'

    def clean(self):
        if self.variant_id and self.event_id and self.variant.event_id != self.event_id:
            raise ValidationError({'variant': 'Typ patrí inému eventu.'})


class EventDate(models.Model):
    """A date an irregular event had (Silk Road, Shadow Legion…): written whenever its next date is set, in the admin or
    the calendar – its `starts_at` is overwritten with every new date (Gether 7. 11. 2026: "pamätať, kedy boli
    naposledy, možno časom budeme vedieť nastaviť ako pravidelné"). A future date moved or cancelled before it
    happened is removed again; kingdom/history.py estimates the next one."""

    event = models.ForeignKey(KingdomEvent, on_delete=models.CASCADE, related_name='past_dates', verbose_name='event')
    start = models.DateTimeField('začiatok')
    end = models.DateTimeField('koniec', null=True, blank=True)
    created_at = models.DateTimeField('zapísané', auto_now_add=True)

    class Meta:
        ordering = ['-start']
        verbose_name = 'termín nepravidelného eventu'
        verbose_name_plural = 'termíny nepravidelných eventov'
        constraints = [models.UniqueConstraint(fields=['event', 'start'], name='one_record_per_event_date')]

    def __str__(self):
        return f'{self.event} {timezone.localtime(self.start):%d. %m. %Y %H:%M}'


class EventNotification(models.Model):
    """A message the worker posts to the Discord channel (webhook) at `send_at`.

    Written by hand in the admin, or generated from a KingdomEvent (event + occurrence_start + offset_minutes).
    """

    class Status(models.TextChoices):
        PENDING = 'pending', 'Naplánovaná'
        SENT = 'sent', 'Odoslaná'
        FAILED = 'failed', 'Chyba'
        CANCELLED = 'cancelled', 'Zrušená'

    title = models.CharField(
        'nadpis', max_length=200, help_text='Do kanála ide, len keď je text prázdny – inak sa pošle iba text.'
    )
    message = models.TextField('text', blank=True, max_length=3500)
    send_at = models.DateTimeField('odoslať', help_text='Čas v Európe/Bratislave.')
    event_start = models.DateTimeField(
        'začiatok eventu (nepovinné)',
        null=True,
        blank=True,
        help_text='Napíše sa do správy v čase kráľovstva aj s odpočtom, keď je text prázdny.',
    )
    mention_role = models.BooleanField(
        'označiť rolu', default=True, help_text='Pingne rolu z poľa ID roly, inak DISCORD_EVENT_ROLE_ID.'
    )
    mention_role_id = models.CharField(
        'ID roly (nepovinné)',
        max_length=24,
        blank=True,
        validators=[discord_id_validator],
        help_text='Prázdne = rola eventu, inak DISCORD_EVENT_ROLE_ID z .env.',
    )
    status = models.CharField('stav', max_length=16, choices=Status.choices, default=Status.PENDING)
    sent_at = models.DateTimeField('odoslaná', null=True, blank=True)
    error = models.TextField('chyba', blank=True)
    event = models.ForeignKey(
        KingdomEvent,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='notifications',
        verbose_name='event kráľovstva',
    )
    occurrence_start = models.DateTimeField('termín eventu', null=True, blank=True)
    # minutes, or EVENING_BEFORE (negative)
    offset_minutes = models.IntegerField('minút pred začiatkom', null=True, blank=True)

    class Meta:
        ordering = ['-send_at']
        verbose_name = 'Discord notifikácia'
        verbose_name_plural = 'Discord notifikácie'
        constraints = [
            models.UniqueConstraint(
                fields=['event', 'occurrence_start', 'offset_minutes'],
                condition=models.Q(event__isnull=False),
                name='one_reminder_per_occurrence',
            )
        ]

    def __str__(self):
        return self.title


class SiteSettings(models.Model):
    """The look of the website (one row, Gether 21. 12. 2026): the superadmin picks one of the designs on /design.
    Kept on the server, so every visitor gets it; design_file.py hands it to nginx, which writes it into the pages."""

    # ids of frontend/src/app/core/design.ts and frontend/src/designs.scss; empty = the default of the kingdom's pack
    design = models.CharField('dizajn webu', max_length=16, blank=True, choices=[(d, d) for d in DESIGNS])

    class Meta:
        verbose_name = 'nastavenia webu'
        verbose_name_plural = 'nastavenia webu'

    def __str__(self):
        return self.design or 'predvolený dizajn'

    @classmethod
    def current_design(cls) -> str:
        """read without creating the row (a GET must not write); a design that no longer exists = the default"""
        design = cls.objects.filter(pk=1).values_list('design', flat=True).first()
        return design if design in DESIGNS else settings.INSTANCE.get('design') or DESIGNS[0]
