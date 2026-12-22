"""The players' screenshots are gone (12. 10. 2026: marches and KvK sign-ups are clicked together, Gether): a daily
sweep removes the files left in the private folders (private_images.py) – no row points to any of them any more. The
photos of the Hall of Fame are still used: only those no place shows go (a delete that failed or was interrupted)."""

from . import private_images
from .models import HallEntry


def sweep_files() -> int:
    return private_images.sweep(set(HallEntry.objects.exclude(photo='').values_list('photo', flat=True)))
