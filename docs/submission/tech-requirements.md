# How Pitwall meets the Codegeist requirements

## Built on Forge (Stage 1)

- 100% Forge: `nodejs26.x` functions (arm64, 256 MB), UI Kit (`render: native`), Forge KVS custom entities, a
  `scheduledTrigger`, and `@forge/api` `asUser()` for all product calls. No Forge Remote and no external egress.
- Modules: `rovo:mcp`, `rovo:agent`, 7 `action`s, `jira:issuePanel`, `jira:globalPage`, `jira:adminPage`,
  `scheduledTrigger`.
- Multi-product: `app.compatibility` requires Jira and optionally includes Confluence (decision pages).
- Working install link: see INSTALL.md (`https://developer.atlassian.com/console/install/d0910321-ae91-4e85-88ff-3de8c9b93207?signature=AYABeGchC1scMBXYXtj6xNoz1LgAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBgb9Gk5aGrNTNIsLpHU5ixQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDLDJgUBYaugLBUbuAAIBEIA77wi4DJVTGK%2FU2FdShtMR%2Bvqxni4S8OuttHfUfxJ7AdlQotVp56UhqrDZetcyViFYZfqzyJ3KCZa%2BjGQAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgE777NFbzbbYYzFlZlF9xDRAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMVgkY1VzL1O1mbhU4AgEQgDs%2BOO7jGURifDkh7NjFG001csh%2BxT05B8gzYAl18jBqJOYor9YfPYTtA2s%2BXG0VyYM5z4UC1hdrikySEQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAd5S6ocdzQ940yw9f0zXxSUAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzEYH82RQKaIW%2BzKXcCARCAO3%2BqQkt639CwGj0b1JoSxyZyLdAVyZmZQeTTcGkSaIRwAg9Xv8sLuGfV%2F3CI3pnp14v2GxejNX70prWeAgAAAAAMAAAQAAAAAAAAAAAAAAAAANfwHM%2BeZufZ09SGQr77RRj%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKi3WtZNTyXrwJ0ijPWbe7Ma5%2Bn%2FSSYBCfXKH3mosFVRXrujSH09zdAUgcTw32v1D3Ab04HlC7X1kSNL9EM6ZjvRFc%3D&product=jira&product=confluence`).

## Rovo MCP (Best app with Atlassian MCP)

- `rovo:mcp` module `pitwall-mcp` exposes 5 tools to external agents through `https://mcp.atlassian.com/forge/<app>`,
  with OAuth 2.1 and per-site admin enablement.
- Verified end to end with **real Claude Code** against a live site: RED → YELLOW → BLUE → debrief → Pit Note
  ([e2e-claude-code.md](../e2e-claude-code.md)).
- Tool descriptions are written for agents (when to call, what to do on RED), inputs accept strings / JSON arrays /
  comma lists, and responses are capped to keep agent context small.
- The same service code backs the in-product **Race Engineer** Rovo agent (`rovo:agent` + 3 actions). It is declared
  and lints clean but was not exercised live: our sites are on Jira Free, which has no Rovo (DECISIONS #10).

## Teamwork Graph

- Curated queries through `api.asUser().requestTeamworkGraph`:
  - `jiraWorkItemDevelopmentArtifacts`: PRs and repos linked to the issue → "Linked work".
  - `jiraWorkItemHierarchy` (`PARENT`, `BLOCKED_BY`): parent and blocker issues → "Linked work" (`Related issue`).
  - `atlassianUserInTeams`: decision owners' teams, shown with a "via Teamwork Graph" tag.
- Read-only graph scopes: `read:graph:issue:jira`, `read:graph:user:atlassian`, `read:graph:team:atlassian`,
  `read:graph:pull-request:external` are used by these queries. `read:graph:page:confluence` and
  `read:graph:commit:external` are requested but currently unused (DECISIONS #11).
- Results are permission-filtered for the calling user. Failures degrade to `contextPartial: true` rather than errors.

## Track fit: Apps for Software Teams

The users are software teams where humans and coding agents share a Jira backlog. Pitwall works where they already
are: Jira issues, the Jira board, Confluence ADRs and comment history. It adds coordination (flags), institutional
memory (Pit Notes) and accountability (provenance comments) without a new tool to learn.

## Quality

- Strict TypeScript, zod validation at every trust boundary, typed error codes with hints, and correlation-id
  structured logs.
- Vitest suite: rules engine, scope overlap, decision-page parser, Pit Note curation, provenance ADF and input
  parsing. Measured test count and `src/domain` coverage: [PROOF.md](../judging/PROOF.md).
- Permission model: `asUser` everywhere, redaction of check-ins on issues the caller can't view, ownership checks on
  mutating tools, and admin-only resolvers.
