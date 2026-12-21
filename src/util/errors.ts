export type ErrorCode = 'INVALID_INPUT' | 'NOT_FOUND' | 'FORBIDDEN' | 'CONFLICT' | 'UPSTREAM' | 'INTERNAL';

export class PitwallError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly hint?: string,
  ) {
    super(message);
  }
}

export interface Failure {
  ok: false;
  code: ErrorCode;
  message: string;
  hint?: string;
  correlationId: string;
}

export const toFailure = (e: unknown, correlationId: string): Failure => {
  if (e instanceof PitwallError) return { ok: false, code: e.code, message: e.message, hint: e.hint, correlationId };
  return { ok: false, code: 'INTERNAL', message: 'Pitwall hit an unexpected error.', hint: 'Retry once; if it persists, share the correlationId with your admin.', correlationId };
};
