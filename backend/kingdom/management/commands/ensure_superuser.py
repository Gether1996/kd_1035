import os

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = (
        'Creates the admin account from DJANGO_SUPERUSER_* env variables if it does not exist yet; in production a new '
        'password in .env replaces the old one, which also ends the sessions signed in with it.'
    )

    def handle(self, *args, **options):
        username = os.environ.get('DJANGO_SUPERUSER_USERNAME')
        password = os.environ.get('DJANGO_SUPERUSER_PASSWORD')
        if not username or not password:
            self.stdout.write('DJANGO_SUPERUSER_USERNAME/PASSWORD not set, skipping.')
            return

        User = get_user_model()
        user = User.objects.filter(username=username).first()
        if user:
            # .env decides who is an admin (accounts/guard.py): with the old password in the database nobody could sign
            # in as one, while a leaked old session would live on. Not in development, each PC has its own .env and one
            # database travels between them in git.
            if settings.SUPERUSER_GUARD and user.is_superuser and not user.check_password(password):
                user.set_password(password)
                user.save(update_fields=['password'])
                self.stdout.write(f'Password of "{username}" changed to the one in .env.')
            return

        User.objects.create_superuser(
            username=username,
            email=os.environ.get('DJANGO_SUPERUSER_EMAIL', ''),
            password=password,
        )
        self.stdout.write(self.style.SUCCESS(f'Superuser "{username}" created.'))
