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

### Block edits on RED and BLUE (optional)

The [guard](../integrations/claude-code/pitwall-guard.mjs) is a Claude Code hook that makes the flag binding. It is one
file with no dependencies and needs Node.js 22.5 or newer. From your repo, with Pitwall cloned next to it:

```bash
mkdir -p .claude
cp ../pitwall-forge/integrations/claude-code/pitwall-guard.mjs .claude/
cp -n ../pitwall-forge/integrations/claude-code/settings.json .claude/   # already have one? merge the "hooks" block
```

| Claude Code tries to | The guard |
|---|---|
| Edit or write a project file with no check-in, or an expired one | Blocks it and says to check in |
| Edit while the flag is RED or BLUE | Blocks it and repeats the reason and next step |
| Edit a file outside the paths it checked in | Blocks it until the paths are re-checked |
| `git commit`, `push` or `merge` without a live YELLOW or GREEN | Blocks it |
| Read, search, run tests, or edit inside its paths on YELLOW or GREEN | Allows it |

Limits: it covers Claude Code sessions in repos where it is installed, not other agents, and it is not a server-side merge
check. A shell command can still change a file, but Claude Code can't then commit it on RED or BLUE. It stops mistakes, not
someone who edits the hook. Turn it off with `PITWALL_GUARD=off`. Tests: `npm run test:guard`.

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
