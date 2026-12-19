from config import site

from ..models import Guide
from ..sanitize import clean_html
from . import MODULES
from .render import render, text, verified_note

OTHER_LANGS = ('cs', 'en')


def rendered_guides(modules=MODULES):
    """Every guide of the meta modules as Guide field values (HTML already in its sanitized form)."""
    for module in modules:
        for order, guide in enumerate(module.GUIDES):
            # a guide checked later than the rest of its module says so ('verified': '2026-11')
            note = verified_note(guide.get('verified', module.VERIFIED), module.NOTE)
            yield {
                'slug': guide['slug'],
                'category': module.CATEGORY,
                'specialty': guide.get('specialty', ''),
                'title_sk': guide['title']['sk'],
                'html_sk': clean_html(render(guide['blocks'], 'sk', note)),
                # the other languages only where the website speaks them (Slovak is the required column)
                **{
                    field: value
                    for lang in OTHER_LANGS
                    for field, value in (
                        (f'title_{lang}', text(guide['title'], lang) if lang in site.langs() else ''),
                        (f'html_{lang}', clean_html(render(guide['blocks'], lang, note)) if lang in site.langs() else ''),
                    )
                },
                'order': order,
            }


def sync_guides(modules=MODULES) -> dict:
    """Creates missing guides and updates the auto_update ones; saves only real changes (keeps updated_at)."""
    stats = {'created': 0, 'updated': 0, 'unpublished': 0}
    slugs = set()
    for data in rendered_guides(modules):
        slugs.add(data['slug'])
        guide = Guide.objects.filter(slug=data['slug']).first()
        if guide is None:
            Guide.objects.create(**data, auto_update=True, is_published=True)
            stats['created'] += 1
        elif guide.auto_update:
            changed = [field for field, value in data.items() if getattr(guide, field) != value]
            if changed == ['order']:
                # another guide was added or dropped: the content is the same, so "Aktualizované" keeps its date
                Guide.objects.filter(pk=guide.pk).update(order=data['order'])
            elif changed:
                for field in changed:
                    setattr(guide, field, data[field])
                guide.save()
                stats['updated'] += 1
    # a guide dropped from the content is hidden, not deleted (its images and links stay)
    stats['unpublished'] = (
        Guide.objects.filter(auto_update=True, is_published=True).exclude(slug__in=slugs).update(is_published=False)
    )
    return stats
