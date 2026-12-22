# What is real in the film

| Scene | Source | Captured |
| --- | --- | --- |
| Claude Code terminals | Recordings of real interactive Claude Code sessions (claude-code, and a second agent labelled cursor) talking to the **production** Pitwall MCP server, captured with `script` and replayed through a headless xterm. The text is untouched. Three things are changed: waiting time is sped up, the camera pushes in, and the dark terminal colours are mirrored to light ones to fit the bright film. | 2026-12-22 |
| Second agent | A second Claude Code session using `agentName: cursor`. It is labelled on screen as a Claude Code session, not the Cursor product. | same |
| Debrief | Recorded through `pitwall-debrief` (commentPosted: true, pitNotesUpdated: 1). The introspection endpoint is part of the seeded RACE scenario; the session itself noted it did not write that code, so the film says "debriefs", not "shipped code". | same |
| Jira panel and board | Screenshots of pitwalls.atlassian.net (production) showing an earlier RED check-in, labelled as such on screen | 2026-12-22 |
| ADR-007 card | The decision title, status, owner and statement as returned live by Pitwall from Confluence page 524289 | 2026-12-22 |
| 1/9 to 9/9 | Research result, not Pitwall's: Muku, NP-Bench, arXiv 2610.07261 | n/a |
| npm test / npm run prove | Real output from this repo at commit of 2026-12-22 | 2026-12-22 |
| Background code | The real `src/domain/rules.ts` | n/a |
| Photos | Wikimedia Commons, adapted (brightened, cropped, blurred, team logos masked): "Red Bull team on the pit lane wall, 2010 Singapore Grand Prix" by LG전자 and "2011 Brazil GP, Lotus pitstop" by Dell Inc., both CC BY 2.0; "Zwartkops Start Afternoon" by Dimitrios Savva and Jarod Guest via Poly Haven, CC0. Credited on the end card. | n/a |
| Voice-over | The author's own recording: denoised with RNNoise, pauses muted, best take per line, sped up 6% | 2026-12-22 |
| Music | Original instrumental track generated with vidIQ's music tool for this film | 2026-12-22 |
| Explainer animations (collision, diagram, flags) | Drawn in the film; they illustrate the concept and are labelled as such by context, not presented as product footage | n/a |

The terminal recordings in the film (SHA-256 of the raw `script` logs; the logs themselves are not in the repo):

```
5745982b327129b8290bc6e6ff455fd3912c251bab099d0d0a83f29defab6318  a1.log
953424a96d5bfe59274364e9b81b99653b6e5e27f6435ae42301942eac1369b7  b1.log
844b897a36375a0f0a6bd77ea683787b51dc5cbce3fa9455fcd41df75af5fb64  a2.log
db7e0becd88fc5f054761327c2d49b4a9956210560d25bf05e77bca4b151ce32  b2.log
fc143ef50f178fda8d5f6cb05cdfe4a5ca5ec5b86744e66ea596c17f7ad1b244  a3.log
```

An earlier headless run of the same scenario is in `docs/judging/capture/claude-code-flow.json`. It is not the footage
in the film.
