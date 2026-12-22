#!/bin/sh
# One database = one kingdom. The data volume remembers its KD_INSTANCE in the file kd_instance; a container of another
# kingdom refuses to start on it. That happens when a second checkout on the server has no COMPOSE_PROJECT_NAME in its
# .env: compose would then give it the volumes of KD 1035. Nothing is read or written before this check.
#   check_instance.sh          check, and mark a volume that has no mark yet (backend)
#   check_instance.sh --check  only check (worker)
set -e
now="${KD_INSTANCE:-kd1035}"
mark="$(dirname "$SQLITE_PATH")/kd_instance"

if [ -s "$mark" ]; then
  owner="$(cat "$mark")"
elif [ -s "$SQLITE_PATH" ]; then
  owner=kd1035 # a database from before the marks: only KD 1035 had one
else
  owner="$now" # brand new
fi

if [ "$owner" != "$now" ]; then
  echo "STOP: this database belongs to $owner, but KD_INSTANCE is $now. Nothing was changed." >&2
  echo "Set COMPOSE_PROJECT_NAME=$now in the .env of the $now checkout and run docker compose up -d --build there," >&2
  echo "then run docker compose up -d --build in the checkout of $owner to bring its website back." >&2
  exit 1
fi

# the site must not stop because of the mark itself (full disk…)
[ "${1:-}" = --check ] || [ -s "$mark" ] || echo "$now" > "$mark" || echo "check_instance: cannot write $mark" >&2
