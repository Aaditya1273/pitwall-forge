import assert from 'node:assert/strict';
import { STEPS, check } from './model';

for (const s of STEPS) assert.equal(check(s.plan).overall, s.expect, JSON.stringify(s.plan));
console.log(`site: ${STEPS.length} demo steps give the flag the page describes`);
