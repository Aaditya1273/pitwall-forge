# How Pitwall meets the Codegeist requirements

## Built on Forge (Stage 1)

- 100% Forge: `nodejs26.x` functions (arm64, 256 MB), UI Kit (`render: native`), Forge KVS custom entities, a
  `scheduledTrigger`, and `@forge/api` `asUser()` for all product calls. No Forge Remote and no external egress.
- Modules: `rovo:mcp`, `rovo:agent`, 7 `action`s, `jira:issuePanel`, `jira:globalPage`, `jira:adminPage`,
  `scheduledTrigger`.
- Multi-product: `app.compatibility` requires Jira and optionally includes Confluence (decision pages).
- Working install link: see INSTALL.md (`<INSTALL_LINK>`).

## Rovo MCP (Best app with Atlassian MCP)

- `rovo:mcp` module `pitwall-mcp` exposes 5 tools to external agents through `https://mcp.atlassian.com/forge/<app>`,
  with OAuth 2.1 and per-site admin enablement.
- Verified end to end with **real Claude Code** against a live site: RED → YELLOW → BLUE → debrief → Pit Note
  ([e2e-claude-code.md](../e2e-claude-code.md)).
- Tool descriptions are written for agents (when to call, what to do on RED), inputs accept strings / JSON arrays /
  comma lists, and responses are capped to keep agent context small.
- The same actions power the in-product **Race Engineer** Rovo agent, so MCP and Rovo share one implementation.

## Teamwork Graph

- Curated queries through `api.asUser().requestTeamworkGraph`:
  - `jiraWorkItemDevelopmentArtifacts`: PRs and repos linked to the issue → "Linked work".
  - `jiraWorkItemHierarchy` (`PARENT`, `BLOCKED_BY`): related issue keys added to the check-in scope.
  - `atlassianUserInTeams`: decision owners' teams, shown with a "via Teamwork Graph" tag.
- Read-only graph scopes: `read:graph:issue:jira`, `read:graph:page:confluence`, `read:graph:user:atlassian`,
  `read:graph:team:atlassian`, `read:graph:pull-request:external`, `read:graph:commit:external`.
- Results are permission-filtered for the calling user. Failures degrade to `contextPartial: true` rather than errors.

## Track fit: Apps for Software Teams

The users are software teams where humans and coding agents share a Jira backlog. Pitwall works where they already
are: Jira issues, the Jira board, Confluence ADRs and comment history. It adds coordination (flags), institutional
memory (Pit Notes) and accountability (provenance comments) without a new tool to learn.

## Quality

- Strict TypeScript, zod validation at every trust boundary, typed error codes with hints, and correlation-id
  structured logs.
- Vitest suite: rules engine, scope overlap, decision-page parser, Pit Note curation, provenance ADF and input
  parsing (~98% coverage of `src/domain`).
- Permission model: `asUser` everywhere, redaction of check-ins on issues the caller can't view, ownership checks on
  mutating tools, and admin-only resolvers.
