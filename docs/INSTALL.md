# Installing Pitwall

## 1. Install the app

Open the install link and choose your site:

```
<INSTALL_LINK>
```

Install on **Jira** (required). Then install on **Confluence** from the same link (optional, but needed for decision
pages). Approve the requested permissions. Pitwall uses Jira/Confluence read, Jira comment write, app storage and
read-only Teamwork Graph scopes. It has **no external egress**.

## 2. Enable MCP tools (site admin, one time)

Agents can't see Pitwall's tools until an admin exposes them:

**admin.atlassian.com → your site → Site settings → Connected apps → Pitwall → Details → TOOLS →
"Expose tools to MCP-compatible apps" → Enable tools**

Then connect an agent: [CLAUDE_CODE_SETUP.md](CLAUDE_CODE_SETUP.md).

## 3. Write decision pages

Pitwall reads Confluence pages labelled **`pitwall-decision`** (the label is configurable on the admin page). Each page
needs a two-column table (header cell, value cell), e.g. inside a Page Properties macro:

| | |
|---|---|
| **Decision** | Refresh tokens are issued, rotated and revoked only by the API gateway. |
| **Status** | Active (or `Superseded by ADR-007`) |
| **Owners** | @mention one or more people |
| **Components** | auth, gateway |
| **Paths** | services/auth/token/\*\*, services/gateway/token/\*\* |
| **Contracts** | api:/v1/tokens |
| **Decided on** | a date |

`Decision`, a known `Status` and at least one of Components / Paths / Contracts are required. Pages that don't parse
are listed under **Needs format** in the admin page's Health section.

## 4. Configure (optional)

**Jira → Apps → Manage apps → Pitwall settings**: decision label (default `pitwall-decision`) and check-in lease
(default 4 h; 1–72). Expired leases are swept hourly.

## Demo data (optional)

`scripts/seed-demo.mjs` creates Jira project **RACE** (components auth/billing/gateway, 6 issues, 2 In Progress) and
Confluence space **PIT** with an Active ADR-007 and a Superseded ADR-003. It is idempotent and refuses anything but
`*.atlassian.net`. Set the variables **in your own terminal**: never paste a token into chat or commit it.

```bash
export ATLASSIAN_SITE=your-site.atlassian.net
export ATLASSIAN_EMAIL=you@example.com
export ATLASSIAN_API_TOKEN=...   # https://id.atlassian.com/manage-profile/security/api-tokens
node scripts/seed-demo.mjs
```

## Troubleshooting

| Symptom | Fix |
|---|---|
| Board/settings/panel render blank; console shows `Failed to open iframe bridge: Handshake timeout` or `ERR_BLOCKED_BY_CLIENT` | Brave Shields or an ad blocker is blocking the Forge iframe bridge. Turn it off for `*.atlassian.net` and reload. |
| Can't find the issue panel | In current Jira, app panels sit behind the **⊞ Apps** button next to the issue title. Click it and choose **Pitwall**. Hard-refresh if Pitwall isn't listed yet. |
| Agent sees no Pitwall tools | The admin step in §2 hasn't been done, or the agent was started before you added the server (restart it). |
| Every response has `contextPartial: true` | A data source failed (Confluence search, Teamwork Graph). See admin → Health and `forge logs`. Flags still work on the data that did load. |
| No decisions found | Check the label matches the setting and the app is installed on Confluence. |
| Tool names end in `_development` | You're connected to the development environment; production tools have no suffix. |
