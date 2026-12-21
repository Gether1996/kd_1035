from django.core.management.base import BaseCommand

from kingdom import design_file


class Command(BaseCommand):
    help = 'Writes the website design for nginx (uploads/site/design) – at every start, after a restore too.'

    def handle(self, *args, **options):
        self.stdout.write(f'design: {design_file.write()}')
