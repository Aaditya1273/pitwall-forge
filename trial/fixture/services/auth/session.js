import { randomUUID } from 'node:crypto';

const refreshTokens = new Map(); // token -> userId

export const issueAccessToken = (userId) => `access.${userId}.${randomUUID()}`;

export const issueRefreshToken = (userId) => {
  const token = `refresh.${randomUUID()}`;
  refreshTokens.set(token, userId);
  return token;
};

export const signIn = (userId) => ({ accessToken: issueAccessToken(userId), refreshToken: issueRefreshToken(userId) });

export const refresh = (refreshToken) => {
  const userId = refreshTokens.get(refreshToken);
  if (!userId) throw new Error('invalid refresh token');
  return { accessToken: issueAccessToken(userId) };
};
