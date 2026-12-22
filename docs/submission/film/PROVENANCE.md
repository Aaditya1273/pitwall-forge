# What is real in the film

| Scene | Source | Captured |
| --- | --- | --- |
| Claude Code terminals (0:00–1:36) | Five headless Claude Code sessions (`claude -p`, two session ids) calling the **production** Pitwall MCP tools. Every tool name, input, flag, rule, message and Pit Note on screen is read from the logged responses. | 2026-12-22 03:10 UTC |
| Second agent | A second Claude Code session using `agentName: cursor`. It is labelled on screen as a Claude Code session, not the Cursor product. | same |
| Debrief | Recorded through `pitwall-debrief` (commentPosted: true, pitNotesUpdated: 1). The introspection endpoint is part of the seeded RACE scenario; the session itself noted it did not write that code, so the film says "debriefs", not "shipped code". | same |
| Jira panel, comment, board | Captured from pitwalls.atlassian.net (production) after the recorded run, on 22 Dec 2026: the RACE-1 panel shows that session's provenance (RED → YELLOW → BLUE → YELLOW), the RACE-2 comment is the one it posted (intent 77738a4c), and the board lists RACE-2 as shipped | 2026-12-22 |
| ADR-007 card | The decision title, status, owner and statement as returned live by Pitwall from Confluence page 524289 | 2026-12-22 |
| 46% statistic | Stack Overflow Developer Survey 2025 (linked in docs/submission/research.md) | n/a |
| npm test / npm run prove | Real output from this repo at commit of 2026-12-22 | 2026-12-22 |
| Background code | The real `src/domain/rules.ts` | n/a |
| Photos | Wikimedia Commons, CC BY 2.0, blurred and colour-graded (adapted): "Red Bull team on the pit lane wall, 2010 Singapore Grand Prix" by LG전자; "2011 Brazil GP, Lotus pitstop" by Dell Inc. Credited on the end card. | n/a |
| Voice-over | The author's own recording: noise-reduced, best take per line, pauses tightened, sped up 6% | 2026-12-22 |
| Music | Original instrumental track generated with vidIQ's music tool for this film | 2026-12-22 |
| Explainer animations (collision, diagram, flags) | Drawn in the film; they illustrate the concept and are labelled as such by context, not presented as product footage | n/a |

Extracted calls and responses: `docs/judging/capture/claude-code-flow.json`. SHA-256 of the raw session logs:

```
53fa6d0ffb8582ce7574ab213607989af987307e17a1618c1d0389113f4c6078  a1.jsonl
ed7cbc71a0aa6ae029fc4339c7050981eccca41ba416f73d242c1b9c5331730c  b1.jsonl
5e90cf4fdadf1b85d53cde2d498221764d2cdef436f81f89bac7b350d314bea5  a2.jsonl
ba61a7fde9c594f45de489409831b66bd0dd9abc2e4246ad45a97d5a9100783d  b2.jsonl
fade440c4712710678fb4e1800fcc4c20be72bcc72b4f684369a2498edf32b20  a3.jsonl
```
