import assert from 'node:assert/strict';
import test from 'node:test';
import { invoiceTotal } from '../services/billing/invoice.js';
import { routes } from '../services/gateway/routes.js';

test('sign in, then refresh', () => {
  const { refreshToken } = routes['POST /v1/sessions']({ userId: 'u1' });
  assert.match(routes['POST /v1/tokens']({ refreshToken }).accessToken, /^access\.u1\./);
});

test('invoice total', () => {
  assert.equal(invoiceTotal([{ amountCents: 500, quantity: 2 }]), 1000);
});
