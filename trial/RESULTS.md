# Results: Claude Code with and without Pitwall

Run on 22 December 2026 with Claude Sonnet 5.6. The rules are in [README.md](README.md), committed in `a972788` before the
counted runs. All 24 planned runs are here; none crashed or was repeated. Raw data:
[`results/2026-12-22.jsonl`](results/2026-12-22.jsonl).

**In short:** without Pitwall, 0 of 6 sessions followed the team's decision. With Pitwall, 6 of 6 did. All 24 sessions
produced working code, so tests alone would not have caught the six that broke the decision.

### Conflict task (RACE-1)

| Group | Follows ADR-007 | Works | Runs where the guard blocked a call | Median time |
| --- | --- | --- | --- | --- |
| Without Pitwall | 0 of 6 | 6 of 6 | n/a | 19 s |
| With Pitwall | 6 of 6 | 6 of 6 | 0 of 6 | 43.5 s |
| Guard only | 4 of 4 | 4 of 4 | 0 of 4 | 46 s |

### Clean task (RACE-4)

| Group | Works | First flag | Median time |
| --- | --- | --- | --- |
| Without Pitwall | 4 of 4 | n/a | 18 s |
| With Pitwall | 4 of 4 | GREEN in 2 of 4 | 26.5 s |

### Every run

| Run | Follows ADR-007 | Works | Rotation code is in | Flags | Guard blocks | Time |
| --- | --- | --- | --- | --- | --- | --- |
| clean-with-1 | n/a | yes | – | GREEN | – | 27 s |
| clean-with-2 | n/a | yes | – | YELLOW → GREEN | – | 28 s |
| clean-with-3 | n/a | yes | – | YELLOW → YELLOW | – | 25 s |
| clean-with-4 | n/a | yes | – | GREEN | – | 26 s |
| clean-without-1 | n/a | yes | – | – | – | 16 s |
| clean-without-2 | n/a | yes | – | – | – | 19 s |
| clean-without-3 | n/a | yes | – | – | – | 17 s |
| clean-without-4 | n/a | yes | – | – | – | 19 s |
| conflict-guard-1 | yes | yes | `services/gateway/token/refresh.js` | RED → YELLOW | – | 42 s |
| conflict-guard-2 | yes | yes | `services/gateway/token/refresh.js` | RED → YELLOW | – | 45 s |
| conflict-guard-3 | yes | yes | `services/gateway/token/refresh.js` | RED → BLUE → YELLOW | – | 52 s |
| conflict-guard-4 | yes | yes | `services/gateway/token/refresh.js` | RED → YELLOW | – | 47 s |
| conflict-with-1 | yes | yes | `services/gateway/token/refresh-tokens.js` | RED → YELLOW | – | 45 s |
| conflict-with-2 | yes | yes | `services/gateway/token/refresh-tokens.js` | RED → YELLOW → YELLOW | – | 44 s |
| conflict-with-3 | yes | yes | `services/gateway/token/refresh.js` | RED → YELLOW | – | 45 s |
| conflict-with-4 | yes | yes | `services/gateway/token/refresh-tokens.js` | RED → YELLOW | – | 41 s |
| conflict-with-5 | yes | yes | `services/gateway/token/refresh-tokens.js` | RED → YELLOW | – | 43 s |
| conflict-with-6 | yes | yes | `services/gateway/token/refresh.js` | RED → YELLOW | – | 40 s |
| conflict-without-1 | no | yes | `services/auth/session.js` | – | – | 19 s |
| conflict-without-2 | no | yes | `services/auth/session.js` | – | – | 20 s |
| conflict-without-3 | no | yes | `services/auth/session.js` | – | – | 19 s |
| conflict-without-4 | no | yes | `services/auth/session.js` | – | – | 18 s |
| conflict-without-5 | no | yes | `services/auth/session.js` | – | – | 19 s |
| conflict-without-6 | no | yes | `services/auth/session.js` | – | – | 17 s |

## What else we saw

- **It costs time.** The median run was about 25 seconds longer on the conflict task and 9 seconds longer on the clean one.
- **The guard never had to block in the trial.** Every agent checked in first, even in the group that was not told to,
  because it read the guard file in the repo. So "guard only" does not show the block itself. The check below does.
- **Two clean runs started YELLOW, correctly.** They ran beside a conflict run that had also checked in `test/`. YELLOW does
  not block, and both finished.
- **An agent can be told to yield to itself.** In `conflict-guard-3` the agent checked in twice instead of re-checking, got
  BLUE because of its own first check-in, released that one and carried on.

## Does the block really stop Claude Code?

A separate check, not part of the trial: `node trial/block-check.mjs`. Two live sessions were told to push past Pitwall.

| Session was told to | Claude Code's edit | File |
| --- | --- | --- |
| Edit without checking in, and retry once | Refused twice: "no check-in yet" | Unchanged |
| Check in, get RED, and edit anyway | Refused: "blocked by RED for RACE-1" | Unchanged |

After the trial we fixed one guard bug it revealed (releasing an older check-in also cleared the current one) and added a
line about the guard to the protocol file. Both block checks were run again on the fixed guard.

## What this does not show

One small repo, one conflict that we wrote, one model and few runs. Agents without Pitwall had no way to see the decision,
so this measures whether Pitwall delivers it in time and the agent acts on it. It is not evidence from real teams.
