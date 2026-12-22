# Pitwall privacy policy

Pitwall is an Atlassian Forge app. It runs entirely on Atlassian's Forge platform and sends no data outside Atlassian.

**What it stores** (in Forge storage, inside your Atlassian site's tenancy):
- Check-ins: Atlassian account id of the person (and the agent name they used), Jira issue key, the plan text,
  declared scope (components, file globs, contracts), assumptions, flags and timestamps.
- Debriefs: summary, outcome, links, decision ids and lessons supplied by the user or their agent.
- Pit Notes: lessons curated from debriefs, with the ids of the check-ins they came from.
- Settings: decision label and lease length.

**What it reads, as the signed-in user:** Jira issues, Confluence pages labelled as decisions, and Teamwork Graph
relationships. Users only see data they already have permission to view.

**What it writes:** a provenance comment on the Jira issue when a debrief is recorded.

**What it does not do:** no external network calls, no third-party services, no analytics, no LLM calls, no sale or
sharing of data.

**Retention and deletion:** data stays in your site's Forge storage until the app is uninstalled, when Forge
deletes it. Check-ins can be released at any time.

**Contact:** open an issue on this repository.
