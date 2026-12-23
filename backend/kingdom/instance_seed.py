"""The first start of another kingdom's website (docs/multi-kd-plan.md): its own alliance, leadership and links.

Migration 0002 seeds the alliance, leadership and links of KD 1035 into every new database. Any other kingdom gets rid
of them and starts with what its pack (instances/<id>/site.json) has in `seed`, if anything; its events get the channel
text in the website's language. Nothing changes on KD 1035. Runs once, on a brand-new database (entrypoint.sh) –
afterwards everything lives in the admin.
"""

from django.db import transaction
from django.utils import timezone

from config import site

from .discord_time import STANDARD_MESSAGES
from .event_templates import MESSAGE
from .models import Alliance, EventDate, KingdomEvent, Officer, SocialLink

# what migration 0002 created for KD 1035
KD1035_ALLIANCE = ('CS35', 'CZ/SK Legends')
KD1035_LINKS = ('https://www.facebook.com/groups/550189483954751', 'https://discord.gg/NhwP6y9ssM')


@transaction.atomic
def apply_seed() -> list[str]:
    """Replaces KD 1035's seed rows with the pack's own, if it has any. Returns what it did (nothing on KD 1035)."""
    if site.is_home():
        return []
    seed = site.instance().get('seed') or {}
    done = []
    tag, name = KD1035_ALLIANCE
    removed, _ = Alliance.objects.filter(tag=tag, name=name).delete()
    removed += SocialLink.objects.filter(url__in=KD1035_LINKS).delete()[0]
    if removed:
        done.append(f'- KD 1035 seed ({removed} rows)')

    data = seed.get('alliance')
    if data and not Alliance.objects.exists():
        alliance = Alliance.objects.create(tag=data.get('tag', ''), name=data['name'])
        done.append(f'+ alliance {alliance}')
        for order, officer in enumerate(seed.get('officers', [])):
            Officer.objects.create(alliance=alliance, order=order, **officer)
            done.append(f'+ officer {officer["name"]}')
    for link in seed.get('links', []):
        if not SocialLink.objects.filter(platform=link['platform']).exists():
            SocialLink.objects.create(**link)
            done.append(f'+ link {link["platform"]}')

    # when the irregular events last ran there: this kingdom's own dates give the guess of the next one (history.py).
    # Only together with KD 1035's seed, i.e. on the first start: run by hand later, it leaves the real history alone
    dates = removed and EventDate.objects.filter(start__lte=timezone.now()).delete()[0]
    if dates:
        done.append(f'- {dates} past dates of irregular events')

    message = STANDARD_MESSAGES[site.default_lang()]
    if message != MESSAGE:
        changed = KingdomEvent.objects.filter(message=MESSAGE).update(message=message)
        if changed:
            done.append(f'~ channel text of {changed} events')
    return done
