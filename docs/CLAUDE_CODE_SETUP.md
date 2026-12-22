# Connect Claude Code (or Cursor) to Pitwall

Prerequisite: Pitwall is installed on your site and an admin has clicked **Enable tools** (see
[INSTALL.md](INSTALL.md) §2).

## Claude Code

```bash
claude mcp add --transport http pitwall https://mcp.atlassian.com/forge/d0910321-ae91-4e85-88ff-3de8c9b93207
```

1. **Restart Claude Code.** MCP servers load at startup, so a running session won't list the new server.
   `claude --continue` resumes your conversation.
2. Run `/mcp` → **pitwall** → **Authenticate**. Approve the Atlassian consent screen in the browser and pick your site.
3. `/mcp` should show pitwall ✔ with 5 tools.
4. Copy [`integrations/claude-code/AGENTS.md`](../integrations/claude-code/AGENTS.md) into your repo (or reference it
   from `CLAUDE.md`) so the agent checks in before editing.

Check with `claude mcp get pitwall`. Before step 2, the status is `Needs authentication`.

## Cursor

`~/.cursor/mcp.json` (or `.cursor/mcp.json` in the repo):

```json
{
  "mcpServers": {
    "pitwall": { "url": "https://mcp.atlassian.com/forge/d0910321-ae91-4e85-88ff-3de8c9b93207" }
  }
}
```

Open Cursor Settings → MCP, click **Login** on pitwall, then add AGENTS.md to your rules.

## Tools

| Tool | Use |
|---|---|
| `pitwall-checkin` | Before editing: issue key, plan, agent name, components / paths / contracts / assumptions. Returns flag and `intentId`. |
| `pitwall-flags` | Re-evaluate after rescoping or acknowledging decisions. Send only changed fields (including `plan`). Renews the lease. |
| `pitwall-debrief` | When done: outcome (SHIPPED / PARTIAL / ABANDONED), summary, decisions used, links, lessons. Posts provenance and saves Pit Notes. |
| `pitwall-context` | Read-only view of an issue: active check-ins, decisions, owners, notes, provenance. |
| `pitwall-release` | Drop a check-in without a debrief. |

In the development environment, tool names carry a `_development` suffix.
