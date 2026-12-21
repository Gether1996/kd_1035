"""The website's design as a small file for nginx: the prerendered pages carry <html data-design="…"> filled in by SSI
from it (frontend/nginx/default.conf.template), so the right look is there with the first byte – no flash, no request
to Django, and it stays when Django is down. A missing file = the default of the kingdom's pack (built into the web).
"""

import os
import tempfile
from pathlib import Path

from django.conf import settings

from .models import SiteSettings


def path() -> Path:
    # on the uploads volume: the only one the web container sees
    return Path(settings.MEDIA_ROOT) / 'site' / 'design'


def write() -> str:
    """Writes the design in use; atomic, so nginx never reads half of it."""
    design = SiteSettings.current_design()
    file = path()
    file.parent.mkdir(parents=True, exist_ok=True)
    handle, temp = tempfile.mkstemp(dir=file.parent)
    try:
        with os.fdopen(handle, 'w', encoding='ascii', newline='') as out:
            out.write(design)
        os.chmod(temp, 0o644)  # nginx runs as another user
        os.replace(temp, file)
    except BaseException:
        Path(temp).unlink(missing_ok=True)
        raise
    return design
