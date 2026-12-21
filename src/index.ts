import Resolver from '@forge/resolver';
import { MCP_URL } from './config';
import { fetchDecisions } from './data/confluence';
import * as jira from './data/jira';
import * as store from './data/store';
import { probe } from './data/twg';
import * as service from './service';
import { PitwallError, toFailure } from './util/errors';
import { errorFields, log, newCorrelationId } from './util/log';

// ---------- Rovo actions / MCP tools ----------

interface ActionPayload { context?: { cloudId?: string; jira?: { issueKey?: unknown; projectKey?: unknown } }; [input: string]: unknown }
interface ActionContext { accountId?: string; principal?: { accountId?: string }; cloudId?: string; installContext?: string }

const cloudFromInstall = (installContext?: string): string => installContext?.match(/site\/([0-9a-f-]{36})/)?.[1] ?? '';

/** Wraps a service call: caller identity from the platform, typed errors, correlation id, bounded logging. */
const action =
  (name: string, fn: (inputs: Record<string, unknown>, caller: service.Caller) => Promise<unknown>) =>
  async (payload: ActionPayload = {}, ctx: ActionContext = {}) => {
    const correlationId = newCorrelationId();
    const started = Date.now();
    const { context: pctx, ...inputs } = payload;
    const caller: service.Caller = {
      accountId: ctx.accountId ?? ctx.principal?.accountId ?? '',
      cloudId: pctx?.cloudId ?? ctx.cloudId ?? cloudFromInstall(ctx.installContext),
    };
    // Rovo passes the viewed issue in context; use it when the model omitted the key.
    if (inputs.issueKey === undefined && typeof pctx?.jira?.issueKey === 'string') inputs.issueKey = pctx.jira.issueKey;
    if (inputs.projectKey === undefined && typeof pctx?.jira?.projectKey === 'string') inputs.projectKey = pctx.jira.projectKey;
    try {
      if (!caller.accountId) throw new PitwallError('FORBIDDEN', 'Pitwall tools need a signed-in Atlassian user.');
      const result = await fn(inputs, caller);
      log('info', 'action.ok', { name, correlationId, ms: Date.now() - started });
      return result;
    } catch (e) {
      const failure = toFailure(e, correlationId);
      log(failure.code === 'INTERNAL' ? 'error' : 'warn', 'action.failed', { name, correlationId, code: failure.code, ms: Date.now() - started, ...errorFields(e) });
      return failure;
    }
  };

export const checkin = action('checkin', service.checkin);
export const flags = action('flags', service.reevaluate);
export const debrief = action('debrief', service.debrief);
export const context = action('context', service.context);
export const release = action('release', service.release);
export const boardSummary = action('boardSummary', (i) => service.board(i));
export const standup = action('standup', (i) => service.standup(i));

// ---------- UI resolvers ----------

interface ResolverContext { accountId?: string; cloudId?: string; moduleKey?: string; extension?: { issue?: { key?: string }; project?: { key?: string } } }

const resolver = new Resolver();

const ui = (name: string, fn: (payload: Record<string, unknown>, ctx: ResolverContext) => Promise<unknown>) =>
  resolver.define(name, async (req) => {
    const ctx = req.context as ResolverContext;
    const correlationId = newCorrelationId();
    try {
      return await fn((req.payload ?? {}) as Record<string, unknown>, ctx);
    } catch (e) {
      const failure = toFailure(e, correlationId);
      log('warn', 'ui.failed', { name, correlationId, code: failure.code, ...errorFields(e) });
      return failure;
    }
  });

const uiCaller = (ctx: ResolverContext): service.Caller => ({ accountId: ctx.accountId ?? '', cloudId: ctx.cloudId ?? '' });

ui('issuePanel', (_p, ctx) => service.context({ issueKey: ctx.extension?.issue?.key }, uiCaller(ctx)));
ui('board', (p) => service.board({ projectKey: p.projectKey }));
ui('projects', () => jira.projects());

const requireAdminModule = (ctx: ResolverContext): void => {
  // jira:adminPage is only rendered for Jira admins; refuse calls from any other module.
  if (ctx.moduleKey !== 'pitwall-admin') throw new PitwallError('FORBIDDEN', 'Settings can only be changed from the Pitwall admin page.');
};

ui('settings', async (_p, ctx) => {
  requireAdminModule(ctx);
  return { ok: true, settings: await store.getSettings(), mcpUrl: MCP_URL };
});

ui('saveSettings', async (p, ctx) => {
  requireAdminModule(ctx);
  const label = String(p.decisionLabel ?? '').trim();
  const leaseHours = Number(p.leaseHours);
  if (!/^[a-z0-9_\-:.]{1,60}$/i.test(label)) throw new PitwallError('INVALID_INPUT', 'Label may only contain letters, digits, - _ : .');
  if (!Number.isInteger(leaseHours) || leaseHours < 1 || leaseHours > 72) throw new PitwallError('INVALID_INPUT', 'Lease must be 1-72 hours.');
  const current = await store.getSettings();
  await store.saveSettings({ ...current, decisionLabel: label, leaseHours });
  return { ok: true, settings: { ...current, decisionLabel: label, leaseHours } };
});

ui('health', async (_p, ctx) => {
  requireAdminModule(ctx);
  const settings = await store.getSettings();
  const site = settings.siteUrl ?? (await jira.siteBaseUrl().catch(() => ''));
  const [graph, decisions] = await Promise.all([probe(), fetchDecisions(settings.decisionLabel, site)]);
  return {
    ok: true,
    siteUrl: site,
    mcpUrl: MCP_URL,
    teamworkGraph: graph,
    confluence: { reachable: !decisions.partial, decisions: decisions.decisions.length, needsFormat: decisions.needsFormat },
  };
});

export const uiResolver = resolver.getDefinitions();

// ---------- scheduled ----------

export const sweep = async () => {
  try {
    const expired = await service.sweepExpired();
    log('info', 'sweep.ok', { expired });
  } catch (e) {
    log('error', 'sweep.failed', errorFields(e));
  }
};
