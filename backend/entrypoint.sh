#!/bin/sh
set -e

# never start on the database of another kingdom
sh /app/check_instance.sh

# brand-new database (first start on a new server) – checked before anything creates the file
# (the mark: a first start stopped half-way is still the first one)
FIRST_START="$(dirname "$SQLITE_PATH")/first_start"
if [ ! -s "$SQLITE_PATH" ] || [ -e "$FIRST_START" ]; then
  FRESH=1
  touch "$FIRST_START"
fi

# fresh dev clone: start from the database snapshot in git (no-op in production – not in the image)
python manage.py import_snapshot --if-empty
python manage.py migrate --noinput
# auto-updated guides (commanders, equipment, events) from backend/guides/meta
python manage.py sync_meta_guides
python manage.py ensure_superuser
# the kingdom's events (kingdom/initial_events.json) once on a new server; afterwards they live in the admin
[ -z "$FRESH" ] || python manage.py seed_initial_events
# another kingdom (KD_INSTANCE): its own alliance and links instead of KD 1035's seed, event texts in its language
[ -z "$FRESH" ] || python manage.py init_instance
rm -f "$FIRST_START"

# the website's design for nginx; the site works without it (the default look)
python manage.py write_design || true

exec "$@"
