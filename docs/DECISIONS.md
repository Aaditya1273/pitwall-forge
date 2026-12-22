# Decisions and deviations

Where the build differs from the original build prompt, the platform docs won. Each entry: what, why.

1. **Teamwork Graph via curated queries, not Cypher.** Raw `cypherQuery` is unavailable to new Forge apps, so Pitwall
   uses the curated fields `jiraWorkItemDevelopmentArtifacts`, `jiraWorkItemHierarchy` and `atlassianUserInTeams`
   through `api.asUser().requestTeamworkGraph`. Missing scopes return empty data, and failed requests set
   `contextPartial`.
2. **Components filtered client-side.** JQL fetches In Progress issues per project; component matching happens in code
   so component names never need escaping into JQL.
3. **Owners are account ids.** Decision owners are parsed from `ri:account-id` mentions; names are resolved via
   `/rest/api/3/user/bulk` and substituted into finding text; an unresolvable id stays raw.
4. **Seed script is plain `.mjs`.** It runs with Node alone (no build step), reads credentials only from env vars, and
   refuses non-`*.atlassian.net` hosts.
5. **Action keys use hyphens** (`pitwall-checkin`, not `pitwall_checkin`) to match Forge module key conventions. The MCP
   gateway exposes them by key.
6. **`_development` suffix.** In the development environment the gateway names tools `pitwall-checkin_development`
   and so on. Production names have no suffix. AGENTS.md refers to the base names.
7. **HUMAN_WIP_OVERLAP matches components only** and skips your own assigned issues. With a single-user demo site,
   seeded issues are unassigned so the rule still fires ("someone has RACE-5 in progress").
8. **ASSUMPTION_SUPERSEDED "changed since" fires only on re-evaluation**, because a fresh check-in has nothing to be
   stale against.
9. **No LLM in the loop.** Flags must be reproducible and explainable to a reviewer. The agent's own model does the
   language work; the Race Engineer agent only phrases Pitwall data.
10. **Race Engineer not exercised live.** The dev site (Free plan) has no Rovo provisioned: admin → AI and Rovo →
   Agents lists no sites. The agent's three actions (`context`, `boardSummary`, `standup`) share the service code the
   MCP tools exercised end to end; `context` was called live via MCP. The module passes `forge lint`.
11. **Two graph scopes are requested but unused.** `read:graph:page:confluence` and `read:graph:commit:external` were
   added for owner and commit lookups that the shipped queries do not make. Removing scopes changes what every
   install has consented to, so we left the manifest unchanged before the deadline; they are the first cleanup.
12. **TWG hierarchy surfaced late.** `jiraWorkItemHierarchy` (parent, blockers) was queried but its result was unused
   until the claim audit; it now appears as "Related issue" under Linked work. Related issue keys in a check-in's
   scope come from Jira REST (parent and issue links), not from TWG.
13. **Redaction happens per viewer, at read time.** Stored findings are computed for whoever checked in. The issue
   panel and board re-run `redactEvidence` for the current viewer, keyed on the issue key in each evidence link. Our own
   adversarial self-review found the earlier check-in-time-only redaction leaked to other viewers; fixed with a test.
14. **Pit Notes are untrusted data.** Lessons come from other agents and people. Every note in a tool response carries
   `untrusted: true` and its source intent ids, and `AGENTS.md` tells agents to treat notes as information, never
   instructions. Human approval of notes is future work.
15. **Check-ins are agent-initiated.** People appear through their In Progress Jira issues and as the account an agent
   acts for; there is no human check-in button yet.

## Bugs found by the live end-to-end run

See [e2e-claude-code.md](e2e-claude-code.md).

- **Re-evaluate wiped scope.** The zod `list()` helper had `.default([])`, so an omitted field parsed as `[]` and
  replaced stored scope. Fix: `optionalList()` (no default) for `pitwall-flags`, plus a test. `pitwall-flags` now also
  accepts `plan`, since overlap evidence was showing a stale plan.
- **Teamwork Graph field mismatch.** `JiraWorkItem` exposes `key`/`summary`, not `title`. The validation error made
  every graph lookup partial. Fixed against the API reference; `contextPartial` is now `false` on healthy calls.
