#!/usr/bin/env node
/**
 * Pitwall guard for Claude Code: turns the flag from advice into a gate.
 *
 * PostToolUse (pitwall tools): remembers the latest flag and declared paths for this session.
 * PreToolUse (Edit, Write, NotebookEdit): denies the edit unless Pitwall has answered YELLOW or GREEN, the check-in
 * is still live, and the file is inside the declared paths. `git commit|push|merge` needs a live YELLOW or GREEN too,
 * so files changed through the shell are caught before they are committed.
 *
 * It fails closed: no check-in, or an unreadable one, means no edit. It stops mistakes, not a hostile agent: whoever
 * can edit this file or the settings can turn it off. Set PITWALL_GUARD=off to disable it.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { isAbsolute, join, matchesGlob, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const STOP = ['RED', 'BLUE'];
const GO = ['YELLOW', 'GREEN'];
const TOOL = /pitwall-(checkin|flags|debrief|release)(_\w+)?$/;
const GIT_LAND = /\bgit\b[^\n;|&]*\s(commit|push|merge)\b/;

/** The tool result as an object, whether Claude Code passes text, content blocks or the object itself. */
export const parseResult = (r) => {
  if (typeof r === 'string') {
    try { return parseResult(JSON.parse(r)); } catch { return null; }
  }
  if (Array.isArray(r)) return r.map((b) => parseResult(b?.text ?? null)).find(Boolean) ?? null;
  if (r && typeof r === 'object') return typeof r.ok === 'boolean' ? r : parseResult(r.content ?? r.structuredContent ?? null);
  return null;
};

/** State after a Pitwall tool ran. A failed call keeps the previous state. */
export const nextState = (state, tool, result) => {
  const kind = TOOL.exec(tool)?.[1];
  if (!kind || !result?.ok) return state;
  // Closing an older check-in must not close the current one.
  if (kind === 'debrief' || kind === 'release') return state && result.intentId !== state.intentId ? state : null;
  return {
    intentId: result.intentId,
    flag: result.flag,
    issueKey: result.issueKey,
    summary: result.summary,
    paths: result.scope?.paths ?? [],
    leaseExpiresAt: result.leaseExpiresAt,
  };
};

const inside = (file, glob) => file === glob || file.startsWith(`${glob.replace(/\/+$/, '')}/`) || matchesGlob(file, glob);

/** Reason to deny, or null to allow. `file` is relative to the project; undefined for git commands. */
export const denyReason = (state, file, now = new Date().toISOString()) => {
  if (!state) return 'Pitwall guard: no check-in yet. Call pitwall-checkin with the issue key, your plan and the paths you will edit, then follow the flag.';
  if (!(state.leaseExpiresAt > now)) return `Pitwall guard: the check-in on ${state.issueKey} has expired. Call pitwall-checkin again.`;
  if (STOP.includes(state.flag)) return `Pitwall guard: blocked by ${state.summary} Change the plan and call pitwall-flags, or stop and tell the user.`;
  if (!GO.includes(state.flag)) return 'Pitwall guard: the last answer had no readable flag. Call pitwall-checkin again.';
  if (file !== undefined && !state.paths.some((g) => inside(file, g))) {
    return `Pitwall guard: ${file} is outside the paths you checked in (${state.paths.join(', ') || 'none'}). Call pitwall-flags with the full new list of paths first.`;
  }
  return null;
};

const main = () => {
  if (process.env.PITWALL_GUARD === 'off') return;
  const e = JSON.parse(readFileSync(0, 'utf8'));
  const dir = join(tmpdir(), `pitwall-guard-${process.getuid?.() ?? 'user'}`);
  const statePath = join(dir, `${String(e.session_id).replace(/[^\w-]/g, '')}.json`);
  let state = null;
  try { state = JSON.parse(readFileSync(statePath, 'utf8')); } catch { /* no check-in yet */ }

  if (e.hook_event_name === 'PostToolUse') {
    const next = nextState(state, e.tool_name, parseResult(e.tool_response));
    if (!next) return rmSync(statePath, { force: true });
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    return writeFileSync(statePath, JSON.stringify(next), { mode: 0o600 });
  }

  let file;
  if (e.tool_name === 'Bash') {
    if (!GIT_LAND.test(e.tool_input?.command ?? '')) return;
  } else {
    const root = process.env.CLAUDE_PROJECT_DIR ?? e.cwd;
    const target = e.tool_input?.file_path ?? e.tool_input?.notebook_path ?? '';
    file = relative(root, resolve(e.cwd ?? root, target)).replace(/\\/g, '/');
    if (file.startsWith('../') || isAbsolute(file)) return; // outside this project, e.g. a scratch file
  }
  const reason = denyReason(state, file);
  if (reason) {
    console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } }));
  }
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try { main(); } catch (err) {
    console.error(`Pitwall guard failed, so the edit is blocked: ${err.message}`);
    process.exit(2); // exit code 2 blocks the tool call in Claude Code
  }
}
