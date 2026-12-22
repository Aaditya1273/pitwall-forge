# Pitwall film: voice-over script

**Recorded** by the author on 2026-12-22 and mixed into the final cut. `captions.srt` follows the placed takes.

**Film:** 2:37 at 1080p60. "This is Pitwall" lands on the music drop at 0:28.75. On-screen text is cued by the word
timings of this recording, and the music ducks under the voice.

| Time | Say |
| --- | --- |
| 0:00 | In a race, drivers can't see the whole track. |
| 0:03 | So the team watches it for them: the pit wall. |
| 0:07 | Your AI coding agents don't have one. |
| 0:12 | Several agents, one codebase. None of them sees the others, or what the team decided. |
| 0:17 | They drive straight into the same code, past a team decision nobody read. |
| 0:22 | Conflicts, found later, at code review. |
| 0:28 | This is Pitwall. The pit wall for your AI coding agents, built on Atlassian Forge. |
| 0:35 | Before an agent writes code, it checks in: its plan, its files, its APIs. |
| 0:40 | Pitwall reads what the agent can't see: Confluence decisions, Jira, |
| 0:45 | the Teamwork Graph, and the other agents. |
| 0:48 | And answers with a flag. |
| 0:51 | Red: the plan breaks a team decision. |
| 0:54 | Blue: yield to the higher-priority work on the same API. |
| 0:58 | Yellow: someone else is here. |
| 1:00 | Green: go. |
| 1:02 | Here is a real session: Claude Code, connected to Pitwall through the Atlassian Rovo MCP server. |
| 1:09 | Claude Code checks in on RACE-1. Its plan breaks decision ADR-007. |
| 1:14 | Red. |
| 1:21 | A second agent, a Claude Code session labelled cursor, |
| 1:25 | takes RACE-2 on the same API, and sees the first agent immediately. |
| 1:30 | RACE-2 has higher priority. |
| 1:33 | So the first agent gets blue. Yield. |
| 1:36 | The second agent finishes and debriefs. |
| 1:39 | Pitwall writes who did what, and why, into Jira. |
| 1:45 | Its lesson reaches the next agent as a Pit Note, |
| 1:49 | marked untrusted: information, not instructions. |
| 1:52 | People see the same flags in Jira. Here, an earlier red check-in on the issue, |
| 1:58 | and on a board for the whole project. |
| 2:01 | All on Atlassian Forge: the Rovo MCP server, Confluence, Jira, the Teamwork Graph, Forge storage and UI Kit. |
| 2:10 | Deterministic. No LLM inside. No data leaves Atlassian. 71 tests pass, and every claim has a command in JUDGES.md. |
| 2:20 | Every race has a pit wall. Check in before you collide. |
| 2:25 | Pitwall. github.com/Aaditya1273/pitwall-forge |
