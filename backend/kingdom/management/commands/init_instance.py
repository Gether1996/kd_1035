from django.core.management.base import BaseCommand

from kingdom.instance_seed import apply_seed


class Command(BaseCommand):
    help = (
        "First start of another kingdom's website: its alliance, leadership and links from instances/<id>/site.json "
        'instead of KD 1035\'s, and the events\' channel text in its language. Does nothing for KD 1035.'
    )

    def handle(self, *args, **options):
        for line in apply_seed():
            self.stdout.write(line)
