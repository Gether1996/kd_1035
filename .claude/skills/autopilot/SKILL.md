---
name: autopilot
description: Starts the autopilot of the KD websites – works nonstop in this session, round after round, finding and fixing defects and building approved novelties, until Gether stops it. Use when Gether types /autopilot or says "spusti autopilota"; also "/autopilot stop" / "zastav autopilota" and "/autopilot stav" / "čo robil autopilot?".
---

# /autopilot – nonstop until Gether stops it

Gether 22. 12. 2026: „zavolám ako skill /autopilot a bude pracovať nonstop, až kým ho nezastavím.“ This skill is the loop; what one round does, and its **Limits**, is in the skill `kd-autopilot` (`.claude/skills/kd-autopilot/SKILL.md`) – read it now and follow it. `A=tools/autopilot/autopilot.sh`.

## Arguments

- none → start (below). Other text → start with it as the focus: the first rounds take the areas or wishes it names before the usual order; its limits stay.
- `stop` → section Stop. `stav` → report: `.autopilot/log.md`, `state.json`, `git log`, whether a round runs (`.autopilot/lock`), what waits for Gether. Short, in Slovak. Start nothing.

## Start

1. `$A resume` (typing /autopilot is the go-ahead after an earlier stop), then `request_keep_awake` with `until: "session_idle"` if the tool exists.
2. One line to Gether: it runs, and that „stop“ here or „zastav autopilota“ anywhere ends it.

## The loop

Repeat: one whole round by `kd-autopilot`, from `$A begin` to `$A end` → one or two Slovak lines (what was fixed, the version, or that nothing was found) → **at once the next round, in the same turn**. The 90 minutes and one release are per round, not for the session. Do not ask whether to go on, do not sum up and stop because a round went well, was empty or because much is done – only Gether ends it.

- Waiting for CI or another long command: run it in the background; its end wakes the session. Before a turn has to end, also call `ScheduleWakeup` (prompt `/autopilot`, 1200 s while something runs) as a safety net. If the tool refuses, go on without it.
- Everything worth remembering is in `.autopilot/` before a round ends, so a summarised conversation loses nothing. After a summary or a wake-up: read `state.json` and `lock`, continue the open round, or begin the next one.
- `$A begin` says another round runs → a session elsewhere holds it: say so once, wake up in 10 minutes and try again.
- Docker or GitHub does not answer, or the usage limit is reached → say it once, wake up in 30–60 minutes and try again. Never work around it.
- Every area checked with nothing significant **and** the critic approved nothing twice in a row → the site is in good shape: from then on one round an hour (`ScheduleWakeup` 3600 s) until something turns up.
- The same step fails three times for the same reason → leave that work on its branch, write it down, take the next area.
- Gether writes something else meanwhile → answer or do it first, then go on. It is not a stop.

## Stop

„stop“, „zastav“, „/autopilot stop“ in this session: `$A stop`, finish nothing more, stop own background tasks, `$A end`, `ScheduleWakeup` with `stop: true` if one is set. In another session also stop the one that runs it (`list_sessions` → `stop_session`). Unfinished work stays in `.autopilot/worktree`; the next `begin` keeps it on a local branch. Close with a short Slovak summary of the whole run: versions, what was fixed, what waits for Gether, how to deploy.
