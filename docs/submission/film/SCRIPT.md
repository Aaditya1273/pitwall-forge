# Pitwall film: voice-over script

**Recorded** by the author on 2026-12-22 and mixed into the final cut. `captions.srt` follows the placed takes.

**Film:** 2:51 at 1080p60. The chapters follow the soundtrack: the build starts at 0:15.75, the drop lands at 0:32.75
on the Pitwall reveal, and the outro begins at about 2:32.

**Recording:**
- Speak each line at its time code, calm and confident, about 140 words a minute.
- One take per row is fine; leave the silences between rows.
- Use a quiet room with the mic about 15 cm away, peaking around −6 dB. Save it as `vo.wav`.

**Mix (music ducked under your voice):**

```sh
ffmpeg -i pitwall-film.mp4 -i vo.wav -filter_complex "[1:a]asplit[v1][v2];[0:a]volume=-3dB[m0];[m0][v1]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=300[m];[m][v2]amix=inputs=2:normalize=0[a]" -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 256k pitwall-film-vo.mp4
```

| Time | Say |
| --- | --- |
| 0:00.4 | In a race, drivers can't see the whole track. |
| 0:05.0 | So the team watches it for them: the pit wall. |
| 0:10.4 | Your AI coding agents don't have one. |
| 0:15.9 | Several agents. One codebase. None of them sees the others, or what the team decided. |
| 0:25.0 | They drive straight into the same code, past a team decision nobody read. |
| 0:28.6 | Conflict. Found later, at code review. |
| 0:32.8 | This is Pitwall. The pit wall for your AI coding agents, built on Atlassian Forge. |
| 0:40.1 | Before an agent writes code, it checks in: its plan, its files, its API. |
| 0:44.4 | Pitwall reads what the agent can't see: Confluence decisions, Jira, the Teamwork Graph, and the other agents. |
| 0:48.4 | And answers with a flag. |
| 0:52.1 | Red: the plan breaks a team decision. Blue: yield to higher-priority work on the same API. Yellow: someone else is here. Green: go. |
| 1:00.1 | Here is a real session: Claude Code, connected to Pitwall through Atlassian’s Rovo MCP server. |
| 1:06.1 | Claude Code checks in on RACE-1. Its plan breaks decision ADR-007. Red. |
| 1:14.6 | It reads the decision and moves the work to the gateway. Red clears. Yellow: a teammate is working there. |
| 1:22.6 | A second agent, a Claude Code session labelled cursor, takes RACE-2 on the same API, and sees the first agent immediately. |
| 1:29.6 | RACE-2 has higher priority. So the first agent gets blue: yield. |
| 1:37.1 | The second agent finishes and debriefs. Pitwall writes who did what, and why, into Jira. |
| 1:44.6 | Its lesson reaches the next agent as a Pit Note, marked untrusted: information, not instructions. |
| 1:52.6 | People see the same flags right in Jira: here, an earlier red check-in on the issue, and on a board for the whole project. |
| 2:06.1 | All on Atlassian Forge: the Rovo MCP server, Confluence, Jira, the Teamwork Graph, Forge storage and UI Kit. |
| 2:15.6 | Deterministic. No LLM inside. No data leaves Atlassian. Seventy-one tests pass, and every claim has a command in JUDGES.md. |
| 2:30.2 | Every race has a pit wall. Check in before you collide. |
| 2:38.0 | Pitwall. github.com/Aaditya1273/pitwall-forge |
