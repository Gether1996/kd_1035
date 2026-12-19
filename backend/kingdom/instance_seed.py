"""The first start of another kingdom's website (docs/multi-kd-plan.md): its own alliance, leadership and links.

Migration 0002 seeds the alliance, leadership and links of KD 1035 into every new database. A kingdom whose pack
(instances/<id>/site.json) has a `seed` replaces them with its own, and its events get the channel text in the
website's language. KD 1035's pack has no seed: nothing changes there. Runs once, on a brand-new database
(entrypoint.sh) – afterwards everything lives in the admin.
"""

from django.db import transaction

from config import site

from .event_templates import MESSAGE
from .models import Alliance, KingdomEvent, Officer, SocialLink

# what migration 0002 created for KD 1035
KD1035_ALLIANCE = ('CS35', 'CZ/SK Legends')
KD1035_LINKS = ('https://www.facebook.com/groups/550189483954751', 'https://discord.gg/NhwP6y9ssM')
# the default channel text of the seeded events in other languages (kingdom.events.render fills it in)
MESSAGES = {
    'cs': '**{name}** začíná {start} ({relative}).',
    'en': '**{name}** starts {start} ({relative}).',
}


@transaction.atomic
def apply_seed() -> list[str]:
    """Replaces KD 1035's seed rows with the pack's own. Returns what it did (empty for a pack without a seed)."""
    seed = site.instance().get('seed')
    if not seed:
        return []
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

    message = MESSAGES.get(site.default_lang())
    if message:
        changed = KingdomEvent.objects.filter(message=MESSAGE).update(message=message)
        if changed:
            done.append(f'~ channel text of {changed} events')
    return done
