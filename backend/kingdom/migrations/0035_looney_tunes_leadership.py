from django.db import migrations

# both R5 (Gether 22. 12. 2026); the same as in instances/kd2492/site.json, which only a brand-new database reads
LEADERSHIP = [('JusTKris', '748932387118907473'), ('ᴸᵀStrinkaa', '232155862746005504')]


def add_leadership(apps, schema_editor):
    """KD 2492 started without its leadership. Only while the alliance has nobody – the admin's own entries stay."""
    Officer = apps.get_model('kingdom', 'Officer')
    for alliance in apps.get_model('kingdom', 'Alliance').objects.filter(name='Looney Tunes', officers=None):
        for order, (name, discord_id) in enumerate(LEADERSHIP):
            Officer.objects.create(
                alliance=alliance, order=order, name=name, title_sk='R5', title_cs='R5', title_en='R5', discord_id=discord_id
            )


class Migration(migrations.Migration):
    dependencies = [('kingdom', '0034_looney_tunes_tag')]

    operations = [migrations.RunPython(add_leadership, migrations.RunPython.noop)]
