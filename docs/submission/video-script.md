# Demo video script (target 2:50, hard stop 3:00)

Judges may stop watching at 3:00, and AI screeners score the spoken transcript. So every key point below is **said
aloud**, Atlassian product names are spoken when they act, and the product is working on screen within 15 seconds.
The spoken script is about 275 words, which leaves room for the on-screen actions at roughly 140 words per minute. Upload captions (.srt) with the video so the transcript
is exact.

**Setup.** Record against the **production** install on pitwalls (tool names have no `_development` suffix), with
RACE-1 clean. Turn off Brave Shields or other ad blockers. Use no background music over speech.

| Time | Criterion | Screen | Say (transcript) |
| --- | --- | --- | --- |
| 0:00–0:15 | Problem | Claude Code terminal: the agent calls `pitwall-checkin` for RACE-1, and the 🔴 RED result appears | "This is Claude Code about to change refresh-token code for a Jira issue. Before it writes a line, it checks in with Pitwall, and gets a red flag." |
| 0:15–0:35 | Problem / impact | Confluence ADR-007 page, then the RED finding text | "Why red? In this demo the team has decided, in Confluence, that refresh tokens belong to the gateway. The agent didn't know. Agents can't see each other, your decisions, or your teammates' work in progress. Today you find out at code review." |
| 0:35–0:50 | Promise | Title card: "Pitwall: race control for humans and AI agents in Jira" | "Pitwall is an Atlassian Forge app. Agents check in over the Rovo MCP server before they edit, and get a flag with evidence and a next step." |
| 0:50–1:20 | Tech | Agent rescopes to the gateway and calls `pitwall-flags` with the ADR-007 acknowledgement → 🟡 YELLOW | "The agent reads the decision, moves the work to the gateway, and acknowledges it. Red clears. Yellow now, because a teammate has RACE-5 in progress there. Pitwall read that from Jira." |
| 1:20–1:45 | Tech / innovation | Second terminal: `cursor` checks in on RACE-2 (High priority), then Claude Code re-checks → 🔵 BLUE | "A second agent, Cursor, picks up a higher-priority issue on the same token contract. Claude Code gets blue: yield, theirs lands first. That ordering is decided before anyone writes conflicting code." |
| 1:45–2:10 | Design | Cursor runs `pitwall-debrief`; cut to RACE-2 in Jira with the green provenance comment; back to Claude Code, where the Pit Note is returned | "When Cursor ships, it debriefs. Pitwall posts a provenance comment on the Jira issue: who, on whose behalf, the flag chain, and the decision relied on. The lesson comes back to the next agent as a Pit Note." |
| 2:10–2:30 | Design | Jira issue panel with a RED check-in (⊞ → Pitwall), then the Pitwall board | "People see the same thing in Jira: the issue panel with decisions, owners and provenance, and a board of everything flagged. Data comes from Jira, Confluence and the Teamwork Graph, always as the signed-in user." |
| 2:30–2:50 | Proof | Terminal: `npm run prove`; JUDGES.md table | "Flags are deterministic, with no LLM in the loop and no data leaving Atlassian. Run npm run prove to replay eight labelled scenarios, including one known miss. Every claim has a file and a command in JUDGES.md." |
| 2:50–3:00 | Close | Repo URL and install link | "Pitwall. Check in before you collide." |

## Captions

After recording, export captions from the final cut (YouTube auto-captions, corrected by hand) and upload them as
`.srt`. Keep the spoken words identical to the table, because the Devpost story reuses these sentences.
