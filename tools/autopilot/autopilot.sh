#!/usr/bin/env bash
# Everything the autopilot (skill kd-autopilot) does outside the code itself. Run it from the main checkout.
#   tools/autopilot/autopilot.sh begin          lock the round, prepare .autopilot/worktree on a fresh origin/main
#   tools/autopilot/autopilot.sh alive          exit 1 when Gether stopped the autopilot – checked before every step
#   tools/autopilot/autopilot.sh check <sha>    push <sha> to the branch autopilot/next, which starts CI; prints the run id
#   tools/autopilot/autopilot.sh ship <sha> [tag]   main := <sha>, only with a green CI run of that very commit
#   tools/autopilot/autopilot.sh stack up|down [kd1035|kd2492]   throwaway production stack of the worktree (:9025)
#   tools/autopilot/autopilot.sh end            stop the throwaway stack, release the lock
#   tools/autopilot/autopilot.sh stop | resume  the STOP file
# State lives in .autopilot/ (git-ignored): STOP, lock, state.json, log.md, worktree/. Nothing here touches the main
# working tree, the dev database or a server.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && { pwd -W 2>/dev/null || pwd; })"  # C:/… for git.exe on Windows
HOME_DIR="$ROOT/.autopilot"
TREE="$HOME_DIR/worktree"
PROJECT=kdauto PORT=9025
STALE_HOURS=3  # an older lock belongs to a round that died (app closed, PC off)
export MSYS_NO_PATHCONV=1
# this project belongs to Gether1996 – gh may have another account active for other projects (CLAUDE.md → Git)
if token="$(gh auth token --user Gether1996 2>/dev/null)" && [ -n "$token" ]; then export GH_TOKEN="$token"; fi
# the hooks export the dev database into the commit; the worktree never carries it
git_() { git -c core.hooksPath=/dev/null "$@"; }
alive() { [ ! -e "$HOME_DIR/STOP" ] || { echo "autopilot: STOPPED by Gether"; return 1; }; }
stack_down() { [ ! -f "$TREE/.env" ] || (cd "$TREE" && docker compose -p "$PROJECT" down -v --remove-orphans 2>&1 | tail -n 1); }

case "${1:-}" in
  begin)
    mkdir -p "$HOME_DIR"
    alive
    if [ -n "$(find "$HOME_DIR/lock" -mmin -$((STALE_HOURS * 60)) 2>/dev/null)" ]; then
      echo "autopilot: another round runs since $(cat "$HOME_DIR/lock")"; exit 1
    fi
    docker info >/dev/null 2>&1 || { echo "autopilot: Docker is not running"; exit 1; }
    git -C "$ROOT" fetch -q origin
    if [ -d "$TREE" ]; then
      # work of a round that died is kept, not thrown away
      if [ -n "$(git -C "$TREE" status --porcelain)" ] || [ -n "$(git -C "$TREE" log --oneline origin/main..HEAD)" ]; then
        keep="attempt/autopilot-$(date +%Y%m%d-%H%M)"
        git_ -C "$TREE" checkout -q -b "$keep"
        git_ -C "$TREE" add -A
        git_ -C "$TREE" commit -q -m "Unfinished autopilot round" || true
        echo "autopilot: the unfinished work of the last round is on the local branch $keep"
      fi
      git_ -C "$TREE" checkout -q --detach origin/main
    else
      git -C "$ROOT" worktree prune
      git_ -C "$ROOT" worktree add -q --detach "$TREE" origin/main
    fi
    date '+%F %T' > "$HOME_DIR/lock"
    echo "autopilot: ready at $(git -C "$TREE" log --oneline -1)"
    ;;
  alive) alive && touch "$HOME_DIR/lock" ;;
  check)
    alive
    sha="$(git -C "$TREE" rev-parse --verify "${2:?sha}^{commit}")"
    git_ -C "$TREE" push -q --force origin "$sha:refs/heads/autopilot/next"
    for _ in $(seq 12); do
      sleep 5
      id="$(cd "$ROOT" && gh run list --workflow ci.yml --branch autopilot/next --commit "$sha" --limit 1 --json databaseId -q '.[0].databaseId')"
      [ -z "$id" ] || { echo "$id"; exit 0; }
    done
    echo "autopilot: CI did not start (the commit must contain the autopilot/next trigger of ci.yml – rebase onto origin/main)" >&2; exit 1
    ;;
  ship)
    alive
    sha="$(git -C "$TREE" rev-parse --verify "${2:?sha}^{commit}")"
    green="$(cd "$ROOT" && gh run list --workflow ci.yml --commit "$sha" --json conclusion -q '[.[]|select(.conclusion=="success")]|length')"
    [ "$green" -gt 0 ] || { echo "autopilot: no green CI run of $sha – not shipping"; exit 1; }
    git -C "$ROOT" fetch -q origin
    git -C "$TREE" merge-base --is-ancestor origin/main "$sha" ||
      { echo "autopilot: main moved meanwhile – rebase the worktree onto origin/main, then check again"; exit 1; }
    refs=("$sha:refs/heads/main")
    if [ -n "${3:-}" ]; then
      [[ "$3" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "bad tag: $3"; exit 2; }
      git -C "$TREE" tag "$3" "$sha"
      refs+=("refs/tags/$3")
    fi
    git_ -C "$TREE" push -q --atomic origin "${refs[@]}" || { [ -z "${3:-}" ] || git -C "$TREE" tag -d "$3"; exit 1; }
    echo "autopilot: main is $(git -C "$TREE" log --oneline -1 "$sha")"
    ;;
  stack)
    case "${2:-}" in
      up)
        alive
        # made-up values only; a random key and password for every start
        cat > "$TREE/.env" <<ENV
KD_INSTANCE=${3:-kd1035}
COMPOSE_PROJECT_NAME=$PROJECT
DJANGO_SECRET_KEY=autopilot-$(openssl rand -hex 32)
DJANGO_DEBUG=0
DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1,host.docker.internal
DJANGO_CSRF_TRUSTED_ORIGINS=http://localhost:$PORT,http://host.docker.internal:$PORT
DJANGO_SECURE_COOKIES=0
DJANGO_NUM_PROXIES=1
DJANGO_SUPERUSER_USERNAME=admin
DJANGO_SUPERUSER_EMAIL=admin@example.com
DJANGO_SUPERUSER_PASSWORD=autopilot-$(openssl rand -hex 16)
SITE_URL=http://localhost:$PORT
WEB_PORT=$PORT
WEB_BIND=127.0.0.1
DISCORD_CLIENT_ID=not-a-real-app
DISCORD_CLIENT_SECRET=not-a-secret
BACKUP_PATH=./backups
ENV
        cd "$TREE"
        docker compose -p "$PROJECT" up -d --build > "$HOME_DIR/stack.log" 2>&1 || { tail -n 30 "$HOME_DIR/stack.log"; exit 1; }
        for _ in $(seq 60); do
          curl -fsS "http://localhost:$PORT/" >/dev/null 2>&1 && curl -fsS "http://localhost:$PORT/api/guides/" >/dev/null 2>&1 &&
            { echo "autopilot: ${3:-kd1035} runs at http://localhost:$PORT (from containers http://host.docker.internal:$PORT)"; exit 0; }
          sleep 2
        done
        docker compose -p "$PROJECT" logs --tail=40; exit 1
        ;;
      down) stack_down ;;
      *) echo "usage: stack up|down [kd1035|kd2492]" >&2; exit 2 ;;
    esac
    ;;
  end) stack_down; rm -f "$HOME_DIR/lock"; echo "autopilot: round closed" ;;
  stop) mkdir -p "$HOME_DIR"; date '+%F %T' > "$HOME_DIR/STOP"; echo "autopilot: stopped" ;;
  resume) rm -f "$HOME_DIR/STOP"; echo "autopilot: may run again" ;;
  *) sed -n 2,12p "${BASH_SOURCE[0]}" | cut -c3-; exit 2 ;;
esac
