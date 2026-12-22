# Pitwall film: script and voice-over

**Length:** 2:52 (172 s), 1080p60, 120 BPM, 86 bars. Every line below is also burned in as on-screen narrator text
and shipped as `captions.srt`, so AI judges get the exact words.

**Voice-over (optional):** read each line at its time code. Use one take per chapter, in a quiet room, with the mic
about 15 cm away. Then mix it in with the music ducked about 6 dB:

```sh
ffmpeg -i pitwall-film.mp4 -i vo.wav -filter_complex "[1:a]asplit[v1][v2];[0:a][v1]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=300[m];[m][v2]amix=inputs=2:normalize=0[a]" -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 256k pitwall-film-vo.mp4
```

| Time | Line |
| --- | --- |
| 0:00.1 | Claude Code was about to edit auth code. |
| 0:03.6 | Pitwall stopped it first. |
| 0:08.1 | The team had already decided otherwise. |
| 0:10.6 | In Confluence. The agent never saw it. |
| 0:15.8 | Coding agents can't see team decisions, teammates' work, or each other. |
| 0:19.4 | 1 of 9 to 9 of 9 clean integrations when parallel coding agents declared scope up front. (Research result, not Pitwall's: Muku, NP-Bench, arXiv 2610.07261) |
| 0:24.5 | Pitwall. Race control for humans and AI agents in Jira. |
| 0:26.4 | An Atlassian Forge app. Agents connect over the Rovo MCP server. |
| 0:28.1 | Claude Code connects through Atlassian's Rovo MCP server. |
| 0:29.6 | Five Pitwall tools, over OAuth, enabled by a site admin. Status: connected. |
| 0:34.1 | Every flag cites its evidence, and says exactly what to do next. |
| 0:38.6 | Built for teams running several agents on one Jira backlog. |
| 0:44.1 | It acknowledged ADR-007 and moved the work to the gateway. |
| 0:45.5 | Red cleared. A teammate is still busy there. |
| 0:48.6 | RACE-5 is a teammate's In Progress Jira issue in the gateway. |
| 0:56.1 | A second agent (another Claude Code session) takes RACE-2. |
| 0:57.5 | It sees the first agent, live. |
| 1:00.6 | Two agents, one API contract: api:/v1/tokens. |
| 1:08.1 | Same API contract, higher priority. |
| 1:09.5 | Blue: yield. Theirs lands first. |
| 1:12.6 | Ordered before anyone writes conflicting code. |
| 1:20.1 | The second session debriefs. |
| 1:21.5 | Pitwall writes the provenance into Jira. |
| 1:28.1 | Its lesson reaches the next agent as a Pit Note, |
| 1:29.6 | marked untrusted: data, not instructions. |
| 1:36.6 | People see the same flags in Jira. |
| 1:43.9 | One board for every flag in the project. |
| 1:52.1 | Built on Atlassian Forge. |
| 1:53.4 | Every product does a job the flag can't do without: Rovo MCP, Confluence, Jira, Teamwork Graph, Forge KVS, UI Kit. |
| 2:06.1 | Deterministic. No LLM in the loop. |
| 2:07.4 | No data leaves Atlassian. |
| 2:08.5 | 71 tests pass. npm run prove: 7 of 8 scenarios match, 1 known miss, 0 false flags. No external egress, no LLM calls. |
| 2:11.4 | Every claim has a file and a command in JUDGES.md. |
| 2:15.8 | Installs on a fresh site from one link. The Confluence warning is expected: that new site has no Confluence yet, and decisions in Confluence are what produce RED flags. |
| 2:28.2 | Agents move fast. |
| 2:29.6 | Check in before you collide. |
| 2:38.0 | Pitwall. Race control for humans and AI agents in Jira. github.com/Aaditya1273/pitwall-forge |
