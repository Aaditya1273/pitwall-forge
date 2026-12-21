import { randomUUID } from 'node:crypto';

/** Structured one-line JSON logs, viewable with `forge logs`. */
export const newCorrelationId = (): string => randomUUID().slice(0, 8);

export const log = (level: 'info' | 'warn' | 'error', event: string, fields: Record<string, unknown> = {}): void => {
  const line = JSON.stringify({ level, event, ...fields });
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
};

export const errorFields = (e: unknown): Record<string, unknown> =>
  e instanceof Error ? { error: e.message, name: e.name } : { error: String(e) };
