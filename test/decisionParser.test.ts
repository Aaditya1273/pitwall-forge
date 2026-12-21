import { describe, expect, it } from 'vitest';
import { parseDecisionPage, type RawPage } from '../src/data/decisionParser';

const page = (storage: string): RawPage => ({
  id: '1001',
  title: 'Refresh tokens move to the gateway',
  url: 'https://race.atlassian.net/wiki/spaces/ENG/pages/1001',
  storage,
  updatedAt: '2026-11-02T00:00:00.000Z',
});

const table = (rows: [string, string][]): string =>
  `<ac:structured-macro ac:name="details"><ac:rich-text-body><table><tbody>${rows
    .map(([k, v]) => `<tr><th><p><strong>${k}</strong></p></th><td>${v}</td></tr>`)
    .join('')}</tbody></table></ac:rich-text-body></ac:structured-macro>`;

describe('parseDecisionPage', () => {
  it('parses a full page-properties table', () => {
    const r = parseDecisionPage(
      page(
        table([
          ['Decision', '<p>Refresh tokens are issued &amp; rotated only by the gateway.</p>'],
          ['Status', '<p>Active</p>'],
          ['Owners', '<p><ac:link><ri:user ri:account-id="acc-grace" /></ac:link> <ac:link><ri:user ri:account-id="acc-linus" /></ac:link></p>'],
          ['Components', '<p>Auth, Gateway</p>'],
          ['Paths', '<ul><li><p><code>services/auth/token/**</code></p></li><li><p>services/gateway/**</p></li></ul>'],
          ['Contracts', '<p>api:/v1/tokens</p>'],
          ['Decided on', '<p><time datetime="2026-11-01" /></p>'],
        ]),
      ),
    );
    expect(r).toEqual({
      ok: true,
      decision: {
        id: '1001',
        title: 'Refresh tokens move to the gateway',
        url: 'https://race.atlassian.net/wiki/spaces/ENG/pages/1001',
        decidedAt: '2026-11-01',
        updatedAt: '2026-11-02T00:00:00.000Z',
        owners: ['acc-grace', 'acc-linus'],
        appliesTo: { components: ['auth', 'gateway'], paths: ['services/auth/token/**', 'services/gateway/**'], contracts: ['api:/v1/tokens'], issueKeys: [] },
        statement: 'Refresh tokens are issued & rotated only by the gateway.',
        status: 'ACTIVE',
      },
    });
  });

  it('reads superseded status, text owners, td labels, entities and a decided-on date', () => {
    const r = parseDecisionPage(
      page(
        '<table><tr><td>Decision:</td><td>Auth owns tokens&#33; &#x41;</td></tr><tr><td>Status</td><td>Superseded by 1001</td></tr>' +
          '<tr><td>Owner</td><td>Grace; Linus</td></tr><tr><td>Component</td><td>auth</td></tr><tr><td>Decided on</td><td>2026-01-05</td></tr>' +
          '<tr><td>single cell</td></tr><tr><td>Unknown</td><td>x</td></tr><tr><td>Component</td><td>ignored duplicate</td></tr></table>',
      ),
    );
    expect(r.ok && r.decision).toMatchObject({
      status: 'SUPERSEDED',
      owners: ['Grace', 'Linus'],
      statement: 'Auth owns tokens! A',
      decidedAt: '2026-01-05',
      appliesTo: { components: ['auth'] },
    });
  });

  it('defaults to Active when no status row exists', () => {
    const r = parseDecisionPage(page(table([['Decision', 'x'], ['Contracts', 'api:/a']])));
    expect(r.ok && r.decision.status).toBe('ACTIVE');
  });

  it('reports every problem for unusable pages', () => {
    expect(parseDecisionPage(page('<p>Just prose, no table &unknown;</p>'))).toEqual({
      ok: false,
      problems: ['Missing "Decision" row', 'No scope: add Components, Paths or Contracts'],
    });
    expect(parseDecisionPage(page(table([['Decision', 'x'], ['Status', 'Maybe'], ['Paths', 'a/**']])))).toEqual({
      ok: false,
      problems: ['Unknown status "Maybe" (use Active or Superseded)'],
    });
  });

  it('handles CDATA code blocks in values', () => {
    const r = parseDecisionPage(page(table([['Decision', 'x'], ['Paths', '<ac:plain-text-body><![CDATA[src/a/**\nsrc/b/**]]></ac:plain-text-body>']])));
    expect(r.ok && r.decision.appliesTo.paths).toEqual(['src/a/**', 'src/b/**']);
  });
});
