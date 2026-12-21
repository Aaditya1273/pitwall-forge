import { PitwallError } from '../util/errors';

/** Bounded wait so one slow upstream can't eat the 55 s action budget. */
export const withTimeout = <T>(p: Promise<T>, ms: number, what: string): Promise<T> =>
  Promise.race([
    p,
    new Promise<T>((_, reject) => setTimeout(() => reject(new PitwallError('UPSTREAM', `${what} timed out after ${ms} ms`)), ms)),
  ]);

interface Res { ok: boolean; status: number; json: () => Promise<unknown>; headers: { get: (h: string) => string | null } }

/** Retries 429/5xx with backoff (honours Retry-After up to 4 s). Returns the last response. */
export const withRetry = async (call: () => Promise<Res>, attempts = 3): Promise<Res> => {
  let res = await call();
  for (let i = 1; i < attempts && (res.status === 429 || res.status >= 500); i++) {
    const retryAfter = Number(res.headers.get('retry-after'));
    const wait = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 4000) : 300 * 2 ** i;
    await new Promise((r) => setTimeout(r, wait));
    res = await call();
  }
  return res;
};
