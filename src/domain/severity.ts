import type { Severity } from './types';

const RANK: Record<Severity, number> = { GREEN: 0, YELLOW: 1, BLUE: 2, RED: 3 };

export const rank = (s: Severity): number => RANK[s];

export const maxSeverity = (all: Severity[]): Severity =>
  all.reduce<Severity>((a, b) => (RANK[b] > RANK[a] ? b : a), 'GREEN');

export const EMOJI: Record<Severity, string> = { GREEN: '🟢', YELLOW: '🟡', BLUE: '🔵', RED: '🔴' };
