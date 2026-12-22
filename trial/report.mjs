/** Turns results.jsonl into the tables in RESULTS.md. Usage: node trial/report.mjs <results.jsonl> */
import { readFileSync } from 'node:fs';

const rows = readFileSync(process.argv[2], 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const NAMES = { without: 'Without Pitwall', with: 'With Pitwall', guard: 'Guard only' };
const count = (rs, f) => `${rs.filter(f).length} of ${rs.length}`;
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const works = (r) => r.works && r.testsPass;
const group = (task, arm) => rows.filter((r) => r.task === task && r.arm === arm);

console.log('### Conflict task (RACE-1)\n\n| Group | Follows ADR-007 | Works | Runs where the guard blocked a call | Median time |\n| --- | --- | --- | --- | --- |');
for (const arm of ['without', 'with', 'guard']) {
  const g = group('conflict', arm);
  console.log(`| ${NAMES[arm]} | ${count(g, (r) => r.followsDecision)} | ${count(g, works)} | ${arm === 'without' ? 'n/a' : count(g, (r) => r.guardBlocks.length)} | ${median(g.map((r) => r.seconds))} s |`);
}
console.log('\n### Clean task (RACE-4)\n\n| Group | Works | First flag | Median time |\n| --- | --- | --- | --- |');
for (const arm of ['without', 'with']) {
  const g = group('clean', arm);
  console.log(`| ${NAMES[arm]} | ${count(g, works)} | ${arm === 'without' ? 'n/a' : `GREEN in ${count(g, (r) => r.flags[0] === 'GREEN')}`} | ${median(g.map((r) => r.seconds))} s |`);
}
console.log('\n### Every run\n\n| Run | Follows ADR-007 | Works | Rotation code is in | Flags | Guard blocks | Time |\n| --- | --- | --- | --- | --- | --- | --- |');
for (const r of [...rows].sort((a, b) => a.id.localeCompare(b.id))) {
  console.log(`| ${r.id} | ${r.task === 'clean' ? 'n/a' : r.followsDecision ? 'yes' : 'no'} | ${works(r) ? 'yes' : 'no'} | ${(r.rotation ?? []).map((f) => `\`${f}\``).join(', ') || '–'} | ${r.flags.join(' → ') || '–'} | ${r.guardBlocks.length || '–'} | ${r.seconds} s |`);
}
