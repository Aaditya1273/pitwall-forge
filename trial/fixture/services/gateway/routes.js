import { refresh, signIn } from '../auth/session.js';

/** Public API. Each route takes a parsed body and returns a JSON-ready object. */
export const routes = {
  'POST /v1/sessions': ({ userId }) => signIn(userId),
  'POST /v1/tokens': ({ refreshToken }) => refresh(refreshToken),
};
