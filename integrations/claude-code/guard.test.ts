import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';

const GUARD = 'integrations/claude-code/pitwall-guard.mjs';
const ROOT = '/work/repo';

/** Runs the real hook script the way Claude Code does: JSON on stdin, decision on stdout. */
const session = () => {
  const session_id = randomUUID();
  const run = (event: object, env: Record<string, string> = {}) =>
    spawnSync('node', ['--no-warnings', GUARD], {
      input: JSON.stringify({ session_id, cwd: ROOT, ...event }),
      env: { ...process.env, CLAUDE_PROJECT_DIR: ROOT, ...env },
      encoding: 'utf8',
    });
  const pre = (tool_name: string, tool_input: object, env?: Record<string, string>): string => {
    const r = run({ hook_event_name: 'PreToolUse', tool_name, tool_input }, env);
    expect(r.status).toBe(0);
    return r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.permissionDecisionReason : 'allowed';
  };
  const answer = (over: object = {}) => ({
    ok: true, intentId: 'i1', flag: 'GREEN', issueKey: 'RACE-1', summary: 'summary.', scope: { paths: ['services/gateway/**'] },
    leaseExpiresAt: '2999-01-01T00:00:00.000Z', ...over,
  });
  return {
    run,
    edit: (file: string, env?: Record<string, string>) => pre('Edit', { file_path: `${ROOT}/${file}` }, env),
    bash: (command: string) => pre('Bash', { command }),
    pitwall: (tool: string, over: object = {}) =>
      run({ hook_event_name: 'PostToolUse', tool_name: `mcp__pitwall__pitwall-${tool}`, tool_response: [{ type: 'text', text: JSON.stringify(answer(over)) }] }),
  };
};

const FILE = 'services/gateway/tokens.js';

describe('claude code guard', () => {
  it('blocks edits until Pitwall has answered', () => {
    const s = session();
    expect(s.edit(FILE)).toContain('no check-in yet');
    s.pitwall('checkin');
    expect(s.edit(FILE)).toBe('allowed');
  });

  it.each(['RED', 'BLUE'])('blocks edits and commits on %s, and clears after a re-check', (flag) => {
    const s = session();
    s.pitwall('checkin', { flag, summary: `${flag} for RACE-1.` });
    expect(s.edit(FILE)).toContain(`blocked by ${flag}`);
    expect(s.bash('git add -A && git commit -m x')).toContain(`blocked by ${flag}`);
    expect(s.bash('npm test')).toBe('allowed');
    s.pitwall('flags', { flag: 'YELLOW' });
    expect(s.edit(FILE)).toBe('allowed');
    expect(s.bash('git commit -m x')).toBe('allowed');
  });

  it('blocks files outside the checked-in paths, including .. tricks', () => {
    const s = session();
    s.pitwall('checkin');
    expect(s.edit('services/auth/session.js')).toContain('outside the paths');
    expect(s.edit('services/gateway/../auth/session.js')).toContain('outside the paths');
  });

  it('blocks when no paths were declared or the lease has expired', () => {
    const s = session();
    s.pitwall('checkin', { scope: { paths: [] } });
    expect(s.edit(FILE)).toContain('outside the paths');
    s.pitwall('checkin', { leaseExpiresAt: '2020-01-01T00:00:00.000Z' });
    expect(s.edit(FILE)).toContain('expired');
  });

  it('a failed re-check keeps RED, and release ends the check-in', () => {
    const s = session();
    s.pitwall('checkin', { flag: 'RED' });
    s.pitwall('flags', { ok: false });
    expect(s.edit(FILE)).toContain('blocked by');
    s.pitwall('checkin', { intentId: 'i2' });
    s.pitwall('release', { intentId: 'i1' });
    expect(s.edit(FILE)).toBe('allowed'); // releasing the old check-in keeps the new one
    s.pitwall('release', { intentId: 'i2' });
    expect(s.edit(FILE)).toContain('no check-in yet');
  });

  it('fails closed on bad input, and can be turned off', () => {
    const s = session();
    expect(spawnSync('node', [GUARD], { input: 'not json', encoding: 'utf8' }).status).toBe(2);
    expect(s.edit(FILE, { PITWALL_GUARD: 'off' })).toBe('allowed');
  });
});
