# Adversarial self-review

This is our own process, not external validation. We gave a fresh AI reviewer, with none of our build context, the
Codegeist criteria, the Devpost text and read access to the repo. We told it to act as a skeptical judge that checks
every claim against the code. We fixed what we could and ran it again. Both reports are summarised faithfully below,
weaknesses included.

## Round 1 (before fixes)

| Criterion | Score |
| --- | --- |
| Technological implementation | 7 |
| Design | 6 |
| Potential impact | 6 |
| Innovation | 7 |
| Presentation | 8 |

Stage One: pass.

Top weaknesses it found:

1. **Permission leak through stored findings.** Findings were redacted once, for the user checking in. The issue
   panel (`context`) and board (`topFinding`) then served those stored findings to other viewers, which could expose
   another issue's key and plan.
2. **"The same flags cover humans and agents" was overstated.** Only agents check in.
3. **The service layer had no tests.** That left ownership checks, the re-evaluate merge, debrief idempotency and the
   sweep untested.
4. **The impact metric was self-graded.** The "no coordination" baseline is 0 by construction.
5. **Stored prompt injection.** Pit Note text was returned verbatim to the next agent.

It also said no screenshot showed a flagged check-in, and that domain-only coverage figures were misleading on their
own.

## What we changed

| Finding | Fix |
| --- | --- |
| 1 | Redaction now runs for the current viewer on every read, keyed on the issue key in each evidence link. Tests: `permission redaction` and `service > issue panel redacts stored findings…`. Deployed. |
| 2 | Claim reworded in JUDGES.md, devpost.md and CLAIMS.md (DECISIONS #15). |
| 3 | Added `test/service.test.ts`, which tests the service with in-memory fakes. PROOF.md reports `src/service.ts` coverage separately from `src/domain/`. |
| 4 | PROOF.md now leads with exact label matches and false flags, calls the baseline "by construction", and adds a known-miss scenario. |
| 5 | Notes in responses now carry `untrusted: true` and their source intent ids, and AGENTS.md tells agents to treat them as data. |

## Round 2 (after fixes)

| Criterion | Score |
| --- | --- |
| Technological implementation | 8 |
| Design | 6 |
| Potential impact | 6 |
| Innovation | 7 |
| Presentation | 9 |

How it rated the round 1 findings:

| Finding | Status |
| --- | --- |
| 1. Permission leak | Resolved; not tested live with a second user |
| 2. Human claim | Resolved |
| 3. Service tests | Mostly resolved; service branch coverage is about 64%, and the `src/data/` adapters are untested |
| 4. Impact metric | Resolved as a claim; real-world impact evidence is still missing |
| 5. Pit Notes | Partly resolved |

Remaining weaknesses it listed:

- **Screenshots** still don't show a populated panel or board.
- **Prefix collision:** substituting `RACE-1` mangled `RACE-12`. This was cosmetic, and is now fixed with a test.
- **The PROOF.md headline table** still led with "0 of 8 vs 8 of 8". It has since been restructured.
- **Pit Notes** have no approval step.
- **Branch coverage** of the `contextPartial` degradation paths is thin.

## Since round 2

- Added production screenshots of a live RED check-in: `img/issue-panel-red.png` and `img/board-red.png`.

- Final pass (same reviewer): Design 6 → 8 after the live screenshots. It flagged that the known-miss scenario was
  counted as a match; PROOF.md now reports 7 of 8 plus 1 listed known miss. It also caught a wrong file path in the
  matrix (fixed) and demo-story wording that read as real history (now "in our demo").

## Still open

- A live permission test with a second user.
- Tests for the `src/data/` adapters and the `contextPartial` branches.
- Human approval of Pit Notes.
- Evidence of real-world impact beyond our own labelled scenarios.
