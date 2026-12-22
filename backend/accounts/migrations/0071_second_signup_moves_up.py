from django.db import migrations


def move_up(apps, schema_editor):
    """A "second" KvK sign-up left alone when the superadmin withdrew the first one: its player could not see it on
    /kvk. It becomes the first one, as when the player withdraws the first."""
    signup = apps.get_model('accounts', 'KvkSignup')
    for row in signup.objects.filter(slot=2):
        if not signup.objects.filter(player_id=row.player_id, role=row.role, slot=1).exists():
            signup.objects.filter(pk=row.pk).update(slot=1)


class Migration(migrations.Migration):

    dependencies = [
        ('accounts', '0070_player_lang_english'),
    ]

    operations = [
        migrations.RunPython(move_up, migrations.RunPython.noop),
    ]
