#!/usr/bin/env bash
# Copies one player's marches from one kingdom's website to another on the same server. Run on the server:
#   bash tools/copy-marches.sh <folder it copies from> <folder it copies to> <Discord ID> [--replace]
# The player has to have signed in with Discord on both websites. The source is only read. A player who already has
# marches there is left alone; --replace deletes those and writes the copied ones. All or nothing.
set -euo pipefail
[ $# -ge 3 ] && [ $# -le 4 ] && { [ $# -eq 3 ] || [ "$4" = --replace ]; } ||
  { echo "usage: bash tools/copy-marches.sh <from folder> <to folder> <Discord ID> [--replace]" >&2; exit 2; }
for dir in "$1" "$2"; do [ -f "$dir/docker-compose.yml" ] || { echo "$dir is not a folder of the website" >&2; exit 2; }; done
[ "$(cd "$1" && pwd -P)" != "$(cd "$2" && pwd -P)" ] || { echo "both folders are the same website" >&2; exit 2; }

run() { # folder, python code; the environment of each website comes from its own .env
  (cd "$1" && unset COMPOSE_PROJECT_NAME KD_INSTANCE &&
    docker compose exec -T -u app -e PLAYER="$3" -e REPLACE="$4" backend python manage.py shell -v 0 -c "$2")
}

common='
import json, os, sys
from django.db import transaction
from accounts.models import March, Player
FIELDS = [f.name for f in March._meta.concrete_fields if f.name not in ("id", "player", "created_at", "updated_at")]
player = Player.objects.filter(discord_id=os.environ["PLAYER"]).first()
'
marches=$(run "$1" "$common"'
if not player: sys.exit("The player is not on the website it copies from.")
print(json.dumps([{f: getattr(m, f) for f in FIELDS} for m in player.marches.all()], default=str))
' "$3" "")

printf '%s' "$marches" | run "$2" "$common"'
rows = json.load(sys.stdin)
if not player: sys.exit("The player is not on the target website yet – sign in there with Discord first.")
if not rows: sys.exit("The player has no marches to copy.")
with transaction.atomic():
    if player.marches.exists():
        if os.environ["REPLACE"] != "--replace": sys.exit("The player already has marches there, nothing changed (--replace overwrites them).")
        player.marches.all().delete()
    for row in rows:
        march = March(player=player, **{f: row[f] for f in FIELDS if f in row})
        march.full_clean()
        march.save()
for m in player.marches.all(): print(f"{m.position}. {m.primary} + {m.secondary}, {len(m.gear)} items")
print(f"{len(rows)} marches copied.")
' "$3" "${4:-}"
