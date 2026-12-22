# Devpost gallery: images and captions

Upload in this order. The captions repeat the story, so a judge who never opens the repo or the video still sees the
loop and the proof. Images are in `docs/judging/img/`.

| # | Image | Caption |
| --- | --- | --- |
| 1 | `issue-panel-red.png` | Live on production: Claude Code checked in on RACE-1 and got 🔴 RED. The plan relies on the superseded ADR-003 and touches ADR-007 without acknowledging it. Each finding links to its Confluence page and says what to do next. |
| 2 | `board-red.png` | The Pitwall board in Jira: every active check-in, grouped into RED, BLUE, YELLOW and GREEN lanes, refreshed every 30 seconds. |
| 3 | `provenance-comment.png` | After shipping, the agent's debrief posts a provenance comment on the Jira issue: who, on whose behalf, the plan, the flags, the decision relied on, and the lesson saved as a Pit Note. |
| 4 | `issue-panel.png` | After the debrief, the issue panel shows the governing decision, its owner, the Pit Note (×1) and the provenance timeline. |
| 5 | `admin-health.png` | Fresh-site install from the share link: settings, copy-paste MCP setup for Claude Code and Cursor, and health checks for Jira, Teamwork Graph and Confluence. |
| 6 | `board-clean-site.png` | The same board on a brand-new site with no Pitwall history: explicit empty states, no setup beyond install. |
| 7 | Screenshot of the README Mermaid diagram on GitHub | Architecture: agents connect over the Rovo MCP gateway to Forge actions. A deterministic rules engine reads Jira, Confluence and the Teamwork Graph as the signed-in user, and stores state in Forge KVS. No external egress, no LLM. |
| 8 | Screenshot of `docs/judging/PROOF.md` | `npm run prove`: 8 labelled scenarios through the real engine: 7 match, 0 false flags, and 1 known miss is listed openly. |
