Run one round of the autopilot of the KD websites (Rise of Kingdoms kingdoms 1035 and 2492). Gether asked for it on 22. 12. 2026: it runs by itself until Gether stops it.

Repository: E:\PC\projekty\kd_1035 (GitHub Gether1996/kd_1035, branch main). Read `.claude/skills/kd-autopilot/SKILL.md` there and follow it exactly, from `tools/autopilot/autopilot.sh begin` to `end`; its section "Limits" has no exceptions. CLAUDE.md holds the project rules.

In short: work only in `.autopilot/worktree`; hunt for defects area by area, reproduce them, fix them with tests; only after three quiet rounds let kd-ideator propose, kd-critic choose and build at most one novelty; ship to main only through `check` and `ship` (green CI of that very commit). Never touch a server, a live website, Discord, `.env`, the dev database or the main working tree. Nobody answers questions during a round: when unsure, leave it and write it down.

If `begin` refuses (stopped by Gether, another round running, Docker not running), report that one line and finish.

Finish with `end`, the state and log written, and a short message to Gether in Slovak.
