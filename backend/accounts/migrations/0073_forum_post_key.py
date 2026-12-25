from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('accounts', '0072_player_evaluation_settings_help'),
    ]

    operations = [
        migrations.AddField(
            model_name='forumpost',
            name='key',
            field=models.CharField(editable=False, max_length=33, null=True, unique=True),
        ),
    ]
