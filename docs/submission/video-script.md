# Demo video script (target 4:15, max 4:30)

Screen: split between a terminal (Claude Code) and Jira/Confluence in the browser. Site: the RACE demo project.

| Time | Screen | Voiceover |
|---|---|---|
| 0:00–0:20 | Title card "Pitwall"; then the Jira RACE board with several issues | "Your team now has more coding agents than engineers. They can't see each other, your decisions, or your in-flight work. Pitwall is race control for people and agents in Jira." |
| 0:20–0:45 | Confluence ADR-007 page: decision table, Status Active, label `pitwall-decision` | "Decisions live where they already do, in Confluence. This ADR says refresh tokens belong to the gateway. Pitwall reads it as structured scope: components, paths, contracts." |
| 0:45–1:25 | Claude Code: user asks to implement token rotation for RACE-1; the agent calls `pitwall-checkin` with auth paths → 🔴 RED with the ADR-007 finding and `requiredAction` | "Before touching code, Claude Code checks in over Atlassian's MCP gateway. Its plan puts rotation in the auth service, which contradicts ADR-007, so the flag is red. The response includes the decision, its owner, and exactly what to do next." |
| 1:25–1:55 | The agent rescopes to `services/gateway/token/rotation/**`, calls `pitwall-flags` with the ack → 🟡 YELLOW (RACE-5 in progress) | "The agent reads the decision, moves the work to the gateway and acknowledges it. Red clears. It's yellow now because a teammate has RACE-5 in progress in the gateway." |
| 1:55–2:25 | Second terminal: agent `cursor` checks in on RACE-2 (High) on the same contract → 🟡 sees claude-code | "A second agent picks up RACE-2 on the same token contract. It immediately sees Claude Code working next to it." |
| 2:25–2:50 | Claude Code re-evaluates → 🔵 BLUE CONTRACT_YIELD | "And Claude Code gets blue: RACE-2 has higher priority on `/v1/tokens`, so it lands first. That's a scheduling decision, made before anyone writes conflicting code." |
| 2:50–3:20 | cursor calls `pitwall-debrief` (SHIPPED, lesson); cut to RACE-2 in Jira showing the green provenance panel | "When cursor ships, it debriefs. Pitwall posts a provenance comment on the issue: who did it, on whose behalf, the flag chain, the decisions it relied on, and the lesson." |
| 3:20–3:40 | Claude Code re-evaluates → BLUE clears, Pit Note returned | "Blue clears. And the lesson comes straight back to Claude Code as a Pit Note: team memory that builds up, not a wiki nobody reads." |
| 3:40–4:00 | Jira: Pitwall issue panel on RACE-1 (⊞ Apps → Pitwall), then the Pitwall board lanes | "Humans see the same thing in Jira: an issue panel with decisions, owners via Teamwork Graph, notes and provenance, and a board of everything flagged." |
| 4:00–4:15 | Terminal: `npm run prove` output, then `docs/judging/PROOF.md` table | "And you can check the engine yourself without a site: `npm run prove` replays eight labelled scenarios, including one known miss, through the real rules and fails CI if any flag changes." |
| 4:15–4:25 | Closing card: "Deterministic · permission-aware · no egress · Forge + Rovo MCP + Teamwork Graph" | "Pitwall. Every agent checks in, every flag has evidence, every change has provenance." |

Recording notes: run `scripts/seed-demo.mjs` first, and release or debrief old intents so the board starts clean.
Production tools have no `_development` suffix, so record against the production install. Turn off Brave Shields
or ad blockers.
