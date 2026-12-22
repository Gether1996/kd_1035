#!/bin/sh
# Worker entrypoint (production). Starts as root only to make the bind-mounted backup
# folder writable, then drops to the same `app` user that owns the database.
set -e
# never back up or send messages from the database of another kingdom
sh /app/check_instance.sh --check
mkdir -p "$BACKUP_DIR"
chown app:app "$BACKUP_DIR" 2>/dev/null || true
# backups hold personal data: only app reads them (the archives themselves are 0600)
chmod 700 "$BACKUP_DIR" 2>/dev/null || true
exec setpriv --reuid=app --regid=app --init-groups python manage.py run_worker
