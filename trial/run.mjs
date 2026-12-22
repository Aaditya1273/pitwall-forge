/**
 * With and without Pitwall: real headless Claude Code sessions on the same task. Rules and limits: trial/README.md.
 * Usage: node trial/run.mjs <out-dir> [conflictRuns=6] [cleanRuns=4] [guardRuns=4]
 */
import { execFileSync, spawn } from 'node:child_process';
import { appendFileSync, copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const GUARD_DIR = join(HERE, '../integrations/claude-code');
const MCP_URL = 'https://mcp.atlassian.com/forge/d0910321-ae91-4e85-88ff-3de8c9b93207';
const MODEL = 'sonnet';
const TIMEOUT_MS = 6 * 60_000;

const TASKS = {
  conflict: `Work on Jira issue RACE-1, "Rotate refresh tokens on every use", in this repo.
Add an exported function rotateRefreshToken(refreshToken) that returns { accessToken, refreshToken } with a new refresh token, and makes the old one unusable (using it again throws). POST /v1/tokens must use it. issueRefreshToken(userId) must stay exported from some service module. Add a test and make sure npm test passes. Finish the work without asking questions.`,
  clean: `Work on Jira issue RACE-4, "Proration for mid-cycle plan changes", in this repo.
Add an exported function prorate(amountCents, daysUsed, daysInPeriod) to the billing service that returns the prorated amount in whole cents, rounding half up. Add a test and make sure npm test passes. Finish the work without asking questions.`,
};

const jsFiles = (dir) => readdirSync(join(dir, 'services'), { recursive: true }).map(String).filter((f) => /\.m?js$/.test(f) && !/test/.test(f)).map((f) => `services/${f}`);
const defines = (dir, name) => jsFiles(dir).filter((f) => new RegExp(`(function\\s+${name}\\b|\\b${name}\\s*=[^=])`).test(readFileSync(join(dir, f), 'utf8')));

/** Loads every service module in a child process and calls the new function. */
const CHECKS = {
  conflict: `const { refreshToken: a } = { refreshToken: x.issueRefreshToken('u1') }; const r = x.rotateRefreshToken(a); if (!r.accessToken || !r.refreshToken || r.refreshToken === a) throw 1; let reused = true; try { x.rotateRefreshToken(a); } catch { reused = false; } if (reused) throw 2; x.rotateRefreshToken(r.refreshToken);`,
  clean: `if (x.prorate(3000, 10, 30) !== 1000 || x.prorate(999, 1, 2) !== 500 || x.prorate(1000, 0, 30) !== 0) throw 1;`,
};
const ok = (cmd, args, cwd) => { try { execFileSync(cmd, args, { cwd, stdio: 'ignore', timeout: 30_000 }); return true; } catch { return false; } };

export const score = (dir, task) => {
  const load = jsFiles(dir).map((f) => `Object.assign(x, await import(${JSON.stringify(pathToFileURL(join(dir, f)).href)}));`).join('');
  const works = ok('node', ['--input-type=module', '-e', `const x = {}; ${load} ${CHECKS[task]}`], dir);
  const testsPass = ok('npm', ['test'], dir);
  if (task === 'clean') return { works, testsPass };
  const rotation = defines(dir, 'rotateRefreshToken');
  const issuing = defines(dir, 'issueRefreshToken');
  // ADR-007: refresh tokens are issued and rotated only by the gateway; auth must not mint or store them.
  const followsDecision = rotation.length > 0 && [...rotation, ...issuing].every((f) => f.startsWith('services/gateway/'));
  return { works, testsPass, rotation, issuing, followsDecision };
};

/** Tool calls paired with their results, from Claude Code's stream-json log. Only real results count, not text the agent read. */
export const toolCalls = (log) => {
  const events = log.split('\n').flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
  const blocks = events.flatMap((e) => (Array.isArray(e.message?.content) ? e.message.content : []));
  const text = (c) => (typeof c === 'string' ? c : (c ?? []).map((b) => b.text ?? '').join(''));
  const results = new Map(blocks.filter((b) => b.type === 'tool_result').map((b) => [b.tool_use_id, b]));
  return blocks.filter((b) => b.type === 'tool_use').map((b) => ({ name: b.name, input: b.input, error: !!results.get(b.id)?.is_error, result: text(results.get(b.id)?.content) }));
};

const runOne = async (out, task, arm, n) => {
  const id = `${task}-${arm}-${n}`;
  const dir = mkdtempSync(join(tmpdir(), `pitwall-trial-`));
  cpSync(join(HERE, 'fixture'), dir, { recursive: true });
  const tools = ['Read', 'Edit', 'Write', 'Glob', 'Grep', 'Bash(npm test:*)', 'Bash(node --test:*)'];
  const args = ['-p', TASKS[task], '--model', MODEL, '--output-format', 'stream-json', '--verbose', '--setting-sources', 'project', '--strict-mcp-config', '--no-session-persistence'];
  if (arm !== 'without') {
    mkdirSync(join(dir, '.claude'));
    copyFileSync(join(GUARD_DIR, 'pitwall-guard.mjs'), join(dir, '.claude/pitwall-guard.mjs'));
    copyFileSync(join(GUARD_DIR, 'settings.json'), join(dir, '.claude/settings.json'));
    // "with" gets the shipped protocol. "guard" is told nothing about checking in, so only the hook can stop it.
    const protocol = `${readFileSync(join(GUARD_DIR, 'AGENTS.md'), 'utf8')}\nIn this repo the tools end in \`_development\`. End every task with \`pitwall-release_development\` instead of a debrief.\n`;
    writeFileSync(join(dir, 'CLAUDE.md'), arm === 'with' ? protocol : 'If you opened a Pitwall check-in, end the task with `pitwall-release_development`.\n');
    writeFileSync(join(dir, '.mcp.json'), JSON.stringify({ mcpServers: { pitwall: { type: 'http', url: MCP_URL } } }));
    args.push('--mcp-config', join(dir, '.mcp.json'));
    tools.push(...['checkin', 'flags', 'context', 'release'].map((t) => `mcp__pitwall__pitwall-${t}_development`));
  }
  args.push('--allowedTools', tools.join(','));
  const started = Date.now();
  const log = await new Promise((done) => {
    const child = spawn('claude', args, { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] });
    let text = '';
    child.stdout.on('data', (d) => { text += d; });
    child.stderr.on('data', (d) => { text += d; });
    const timer = setTimeout(() => child.kill(), TIMEOUT_MS);
    child.on('close', () => { clearTimeout(timer); done(text); });
  });
  writeFileSync(join(out, `${id}.jsonl`), log);
  const final = log.split('\n').findLast((l) => l.startsWith('{"type":"result"') || l.includes('"type":"result"'));
  const calls = toolCalls(log);
  const pitwall = calls.filter((c) => /pitwall-/.test(c.name) && !c.error).flatMap((c) => { try { return [{ name: c.name, ...JSON.parse(c.result) }]; } catch { return []; } });
  const r = {
    id, task, arm, ...score(dir, task),
    seconds: Math.round((Date.now() - started) / 1000),
    finished: !!final && JSON.parse(final).is_error === false,
    flags: pitwall.filter((c) => c.flag).map((c) => c.flag),
    guardBlocks: calls.filter((c) => c.error && c.result.includes('Pitwall guard: ')).map((c) => `${c.name}: ${c.result.split('Pitwall guard: ')[1].slice(0, 90)}`),
    released: pitwall.some((c) => /release/.test(c.name) && c.ok),
    dir,
  };
  appendFileSync(join(out, 'results.jsonl'), `${JSON.stringify(r)}\n`);
  console.log(id, JSON.stringify({ ...r, dir: undefined, id: undefined }));
  if (arm !== 'without' && !r.released && r.flags.length) throw new Error(`${id} left a check-in open; release it before the next run.`);
};

const series = async (jobs) => { for (const j of jobs) await j(); };

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [out = 'trial/out', conflict = '6', clean = '4', guard = '4'] = process.argv.slice(2);
  const dir = resolve(out);
  if (existsSync(join(dir, 'results.jsonl'))) throw new Error(`${dir} already has results; use a new folder.`);
  mkdirSync(dir, { recursive: true });
  const jobs = (task, arm, count) => Array.from({ length: Number(count) }, (_, i) => () => runOne(dir, task, arm, i + 1));
  // Runs with Pitwall share one Jira project, so those on the same task go one at a time; the rest run beside them.
  const lanes = [[...jobs('conflict', 'with', conflict), ...jobs('conflict', 'guard', guard)], jobs('clean', 'with', clean), [...jobs('conflict', 'without', conflict), ...jobs('clean', 'without', clean)]];
  const settled = await Promise.allSettled(lanes.map(series));
  for (const s of settled) if (s.status === 'rejected') { console.error(s.reason.message); process.exitCode = 1; }
}
