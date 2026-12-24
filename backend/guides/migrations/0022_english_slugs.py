"""The guides get English addresses (Gether 24. 12. 2026); the old ones redirect (guides/slugs.py). It runs before
sync_meta_guides, which finds the meta guides by slug. A guide already standing on the new address is left alone."""

from django.db import migrations

from guides.slugs import MOVED


def rename(apps, schema_editor):
    Guide = apps.get_model('guides', 'Guide')
    taken = set(Guide.objects.values_list('slug', flat=True))
    for old, new in MOVED.items():
        if old in taken and new not in taken:
            # update(): "Aktualizované" keeps its date
            Guide.objects.filter(slug=old).update(slug=new)


class Migration(migrations.Migration):
    dependencies = [('guides', '0021_guide_english')]

    operations = [migrations.RunPython(rename, migrations.RunPython.noop)]
