from django.db import migrations, models


class Migration(migrations.Migration):
    """three more designs of the website: only the choices change, the table stays as it is"""

    dependencies = [
        ('kingdom', '0031_site_settings'),
    ]

    operations = [
        migrations.AlterField(
            model_name='sitesettings',
            name='design',
            field=models.CharField(
                blank=True,
                choices=[(d, d) for d in ['dusk', 'fjord', 'oasis', 'jade', 'siege', 'throne', 'moonlit', 'wildwood']],
                max_length=16,
                verbose_name='dizajn webu',
            ),
        ),
    ]
