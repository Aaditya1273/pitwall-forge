#!/usr/bin/env node
/**
 * Seeds the Pitwall demo on a DEV site only. Idempotent: re-running finds existing objects.
 *
 *   ATLASSIAN_SITE=pitwalls.atlassian.net ATLASSIAN_EMAIL=you@x.com ATLASSIAN_API_TOKEN=... node scripts/seed-demo.mjs
 *
 * Creates: Jira project RACE (components auth, billing, gateway) with 6 issues, two of them In Progress;
 * Confluence space PIT with one ACTIVE and one SUPERSEDED decision page labelled `pitwall-decision`.
 * The token is read from the environment and never printed.
 */

const site = process.env.ATLASSIAN_SITE?.replace(/^https?:\/\//, '').replace(/\/+$/, '');
const email = process.env.ATLASSIAN_EMAIL;
const token = process.env.ATLASSIAN_API_TOKEN;
if (!site || !email || !token) {
  console.error('Set ATLASSIAN_SITE, ATLASSIAN_EMAIL and ATLASSIAN_API_TOKEN (https://id.atlassian.com/manage-profile/security/api-tokens).');
  process.exit(1);
}
if (!/\.atlassian\.net$/.test(site)) {
  console.error(`Refusing to seed ${site}: expected a *.atlassian.net dev site.`);
  process.exit(1);
}

const base = `https://${site}`;
const auth = `Basic ${Buffer.from(`${email}:${token}`).toString('base64')}`;

const call = async (method, path, body, { allow = [] } = {}) => {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { Authorization: auth, Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok && !allow.includes(res.status)) {
    throw new Error(`${method} ${path} -> ${res.status}: ${(await res.text()).slice(0, 400)}`);
  }
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
};

const PROJECT = 'RACE';
const SPACE = 'PIT';
const LABEL = 'pitwall-decision';

const me = (await call('GET', '/rest/api/3/myself')).body;
console.log(`Seeding ${base} as ${me.displayName}`);

// ---------- Jira project ----------
let project = (await call('GET', `/rest/api/3/project/${PROJECT}`, null, { allow: [404] })).body;
if (!project?.key) {
  await call('POST', '/rest/api/3/project', {
    key: PROJECT,
    name: 'Race Platform',
    projectTypeKey: 'software',
    projectTemplateKey: 'com.pyxis.greenhopper.jira:gh-simplified-kanban-classic',
    leadAccountId: me.accountId,
    assigneeType: 'UNASSIGNED',
  });
  project = (await call('GET', `/rest/api/3/project/${PROJECT}`)).body;
  console.log(`✔ Created project ${PROJECT}`);
} else console.log(`• Project ${PROJECT} exists`);

const components = {};
for (const c of project.components ?? []) components[c.name] = c.id;
for (const name of ['auth', 'billing', 'gateway']) {
  if (components[name]) continue;
  const created = (await call('POST', '/rest/api/3/component', { name, project: PROJECT, description: `${name} service` })).body;
  components[name] = created.id;
  console.log(`✔ Component ${name}`);
}

const ISSUES = [
  { summary: 'Rotate refresh tokens on every use', component: 'auth', priority: 'Medium', inProgress: false },
  { summary: 'Add token introspection endpoint', component: 'gateway', priority: 'High', inProgress: false },
  { summary: 'Rate-limit login attempts per IP', component: 'auth', priority: 'Medium', inProgress: true },
  { summary: 'Proration for mid-cycle plan changes', component: 'billing', priority: 'Low', inProgress: false },
  { summary: 'Gateway: version /v1/tokens contract', component: 'gateway', priority: 'Highest', inProgress: true },
  { summary: 'Invoice PDF footer shows VAT id', component: 'billing', priority: 'Lowest', inProgress: false },
];

const adf = (text) => ({ type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] });
const jql = async (q) => (await call('POST', '/rest/api/3/search/jql', { jql: q, fields: ['summary', 'status'], maxResults: 100 })).body.issues ?? [];
const existing = await jql(`project = ${PROJECT}`);
const types = (await call('GET', `/rest/api/3/issue/createmeta/${PROJECT}/issuetypes`)).body;
const taskType = (types.issueTypes ?? types.values ?? []).find((t) => /task|story/i.test(t.name)) ?? (types.issueTypes ?? types.values)[0];

const keys = {};
for (const spec of ISSUES) {
  let issue = existing.find((i) => i.fields.summary === spec.summary);
  if (!issue) {
    const fields = {
      project: { key: PROJECT },
      summary: spec.summary,
      issuetype: { id: taskType.id },
      components: [{ id: components[spec.component] }],
      description: adf(`Demo issue for Pitwall (${spec.component}).`),
    };
    const created = await call('POST', '/rest/api/3/issue', { fields: { ...fields, priority: { name: spec.priority } } }, { allow: [400] });
    issue = created.status === 400 ? (await call('POST', '/rest/api/3/issue', { fields })).body : created.body; // priority may be hidden on the screen
    console.log(`✔ ${issue.key} ${spec.summary}`);
  } else console.log(`• ${issue.key} exists`);
  keys[spec.summary] = issue.key;
  if (spec.inProgress) {
    const transitions = (await call('GET', `/rest/api/3/issue/${issue.key}/transitions`)).body.transitions ?? [];
    const t = transitions.find((x) => x.to?.statusCategory?.key === 'indeterminate');
    if (t) await call('POST', `/rest/api/3/issue/${issue.key}/transitions`, { transition: { id: t.id } });
  }
}

// ---------- Confluence space + decision pages ----------
let space = (await call('GET', `/wiki/api/v2/spaces?keys=${SPACE}`)).body.results?.[0];
if (!space) {
  space = (await call('POST', '/wiki/api/v2/spaces', { key: SPACE, name: 'Platform Decisions' })).body;
  console.log(`✔ Created Confluence space ${SPACE}`);
} else console.log(`• Space ${SPACE} exists`);

const mention = `<ac:link><ri:user ri:account-id="${me.accountId}" /></ac:link>`;
const decisionBody = ({ decision, status, components: comps, paths, contracts, decided, context }) => `
<p>${context}</p>
<ac:structured-macro ac:name="details"><ac:rich-text-body>
<table><tbody>
<tr><th><p>Decision</p></th><td><p>${decision}</p></td></tr>
<tr><th><p>Status</p></th><td><p>${status}</p></td></tr>
<tr><th><p>Owners</p></th><td><p>${mention}</p></td></tr>
<tr><th><p>Components</p></th><td><p>${comps}</p></td></tr>
<tr><th><p>Paths</p></th><td><p>${paths}</p></td></tr>
<tr><th><p>Contracts</p></th><td><p>${contracts}</p></td></tr>
<tr><th><p>Decided on</p></th><td><p>${decided}</p></td></tr>
</tbody></table>
</ac:rich-text-body></ac:structured-macro>`;

const PAGES = [
  {
    title: 'ADR-007: Refresh tokens move to the gateway',
    decision: 'Refresh tokens are issued, rotated and revoked only by the API gateway. The auth service must not mint or store refresh tokens.',
    status: 'Active',
    components: 'auth, gateway',
    paths: 'services/auth/token/**, services/gateway/token/**',
    contracts: 'api:/v1/tokens',
    decided: '2026-11-18',
    context: 'Context: token theft incident review. Centralising rotation in the gateway gives one revocation point.',
  },
  {
    title: 'ADR-003: Auth service owns refresh tokens',
    decision: 'The auth service issues and stores refresh tokens.',
    status: 'Superseded by ADR-007',
    components: 'auth',
    paths: 'services/auth/token/**',
    contracts: 'api:/v1/tokens',
    decided: '2025-06-02',
    context: 'Original design. Superseded after the gateway migration.',
  },
];

for (const p of PAGES) {
  const found = (await call('GET', `/wiki/api/v2/spaces/${space.id}/pages?title=${encodeURIComponent(p.title)}`)).body.results?.[0];
  let pageId = found?.id;
  if (!pageId) {
    pageId = (await call('POST', '/wiki/api/v2/pages', { spaceId: space.id, status: 'current', title: p.title, body: { representation: 'storage', value: decisionBody(p) } })).body.id;
    console.log(`✔ Page ${p.title}`);
  } else console.log(`• Page ${p.title} exists`);
  await call('POST', `/wiki/rest/api/content/${pageId}/label`, [{ prefix: 'global', name: LABEL }]);
}

console.log('\nDone. Issues:', Object.values(keys).join(', '));
console.log(`Board: ${base}/jira/apps (Pitwall board) · Decisions: ${base}/wiki/spaces/${SPACE}`);
