#!/usr/bin/env bash
# The pack of a new kingdom, instances/kd<number>/: settings with general texts and its pictures (the number on the
# og-image, Discord banner and avatar). Nothing in it is about KD 1035; what is known of the kingdom is filled in by
# hand afterwards (README → Ďalšie kráľovstvo).
#   tools/new-kd.sh 3000 en          English only
#   tools/new-kd.sh 3000 sk,cs,en    the first language is the default one (no prefix in the address)
# Runs in the kd1035-artgen image without a bind mount (Docker Desktop on Windows fails on it now and then).
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
export MSYS_NO_PATHCONV=1

[ $# -eq 2 ] || { echo "usage: tools/new-kd.sh <number> <langs, e.g. en or sk,cs,en>" >&2; exit 2; }
[ ! -e "instances/kd$1" ] || { echo "instances/kd$1 already exists" >&2; exit 1; }
docker image inspect kd1035-artgen >/dev/null 2>&1 || docker build -t kd1035-artgen tools/background

out=$(mktemp)
trap 'rm -f "$out"' EXIT
tar -c tools/background tools/new-kd instances frontend/public/img/hero frontend/public/img/scenery \
  frontend/public/icons frontend/public/favicon.ico frontend/public/favicon.svg |
  docker run -i --rm --entrypoint sh kd1035-artgen -c '
    { tar -xi &&
      python tools/new-kd/make_pack.py write "$1" "$2" &&
      python tools/background/generate.py --instance "instances/kd$1" --raster --discord &&
      python tools/new-kd/make_pack.py prune "$1"; } >&2 &&
    tar -c "instances/kd$1"' sh "$1" "$2" >"$out"
tar -xf "$out"
find "instances/kd$1" -type f
echo "Next: README → Ďalšie kráľovstvo (site.json: aliancia, vedenie, odkazy, kvkStart; .env: KD_INSTANCE=kd$1)."
