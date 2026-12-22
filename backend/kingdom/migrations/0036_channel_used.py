from django.db import migrations, models


def used_before(apps, schema_editor):
    # every event whose channel is on now, or that was ever set to @everyone, had its first switch-on already
    events = apps.get_model('kingdom', 'KingdomEvent').objects
    events.filter(models.Q(notify_discord=True) | models.Q(mention_everyone=True)).update(channel_used=True)


class Migration(migrations.Migration):
    """a new column (the channel was switched on for the event before) and help texts in the admin"""

    dependencies = [
        ('kingdom', '0035_looney_tunes_leadership'),
    ]

    operations = [
        migrations.AddField(
            model_name='kingdomevent',
            name='channel_used',
            field=models.BooleanField(default=False, editable=False, verbose_name='kanál už bol zapnutý'),
        ),
        migrations.RunPython(used_before, migrations.RunPython.noop),
        migrations.AlterField(
            model_name='eventnotification',
            name='title',
            field=models.CharField(
                help_text='Do kanála ide, len keď je text prázdny – inak sa pošle iba text.',
                max_length=200,
                verbose_name='nadpis',
            ),
        ),
        migrations.AlterField(
            model_name='eventnotification',
            name='event_start',
            field=models.DateTimeField(
                blank=True,
                help_text='Napíše sa do správy v čase kráľovstva aj s odpočtom, keď je text prázdny.',
                null=True,
                verbose_name='začiatok eventu (nepovinné)',
            ),
        ),
    ]
