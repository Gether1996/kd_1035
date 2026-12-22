from django.db import migrations


def fill_tag(apps, schema_editor):
    """KD 2492 started before the tag of its alliance was known (Gether 22. 12. 2026: the alliance's page in the game).
    Only while the tag is empty – nothing on any other website, nothing the admin has filled in."""
    apps.get_model('kingdom', 'Alliance').objects.filter(name='Looney Tunes', tag='').update(tag='LT92')


class Migration(migrations.Migration):
    dependencies = [('kingdom', '0033_mist_design')]

    operations = [migrations.RunPython(fill_tag, migrations.RunPython.noop)]
