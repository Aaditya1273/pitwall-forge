import picomatch from 'picomatch';
import type { Scope } from './types';

const uniq = (xs: string[]): string[] => [...new Set(xs)];

export const normPath = (p: string): string =>
  p.trim().replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '');

export const normScope = (s: Partial<Scope>): Scope => ({
  components: uniq((s.components ?? []).map((c) => c.trim().toLowerCase()).filter(Boolean)),
  paths: uniq((s.paths ?? []).map(normPath).filter(Boolean)),
  contracts: uniq((s.contracts ?? []).map((c) => c.trim()).filter(Boolean)),
  issueKeys: uniq((s.issueKeys ?? []).map((k) => k.trim().toUpperCase()).filter(Boolean)),
});

/** Directory-ish part of a glob before the first glob char ("src/auth/**" -> "src/auth"). */
const staticBase = (glob: string): string => picomatch.scan(glob).base;

const isUnder = (path: string, dir: string): boolean =>
  dir === '' || path === dir || path.startsWith(dir + '/');

/**
 * Conservative glob overlap heuristic. Two globs overlap when:
 *  1. either glob matches the other as a literal path, or matches the other's static base; or
 *  2. both share the same static base directory ("src/*.ts" vs "src/*.js" counts); or
 *  3. one static base sits under the other's and the shallower glob is recursive ("**").
 * It errs towards reporting overlap: a false YELLOW is cheaper than a silent collision.
 */
export const globsOverlap = (a: string, b: string): boolean => {
  if (a === b) return true;
  const opts = { dot: true };
  if (picomatch(a, opts)(b) || picomatch(b, opts)(a)) return true;
  const baseA = staticBase(a);
  const baseB = staticBase(b);
  if (baseA && picomatch(b, opts)(baseA)) return true;
  if (baseB && picomatch(a, opts)(baseB)) return true;
  if (baseA === baseB) return true;
  if (a.includes('**') && isUnder(baseB, baseA)) return true;
  return b.includes('**') && isUnder(baseA, baseB);
};

export interface Overlap {
  components: string[];
  paths: [string, string][];
  contracts: string[];
}

export const overlap = (a: Scope, b: Scope): Overlap => ({
  components: a.components.filter((c) => b.components.includes(c)),
  paths: a.paths.flatMap((pa) => b.paths.filter((pb) => globsOverlap(pa, pb)).map((pb): [string, string] => [pa, pb])),
  contracts: a.contracts.filter((c) => b.contracts.includes(c)),
});

export const hasOverlap = (o: Overlap): boolean =>
  o.components.length > 0 || o.paths.length > 0 || o.contracts.length > 0;

export const describeOverlap = (o: Overlap): string =>
  [
    o.components.length ? `components ${o.components.join(', ')}` : '',
    o.paths.length ? `paths ${o.paths.map(([x, y]) => (x === y ? x : `${x} ↔ ${y}`)).join(', ')}` : '',
    o.contracts.length ? `contracts ${o.contracts.join(', ')}` : '',
  ]
    .filter(Boolean)
    .join('; ');
