import { EMOJI } from './severity';
import type { Debrief, Intent } from './types';

/** Atlassian Document Format for the provenance comment posted on debrief. */

type Mark = { type: 'strong' } | { type: 'code' } | { type: 'link'; attrs: { href: string } };
type Text = { type: 'text'; text: string; marks?: Mark[] };
type Paragraph = { type: 'paragraph'; content: Text[] };
type ListItem = { type: 'listItem'; content: Paragraph[] };
type BulletList = { type: 'bulletList'; content: ListItem[] };
type Panel = { type: 'panel'; attrs: { panelType: 'info' | 'success' | 'warning' | 'error' | 'note' }; content: (Paragraph | BulletList)[] };
export type AdfDoc = { type: 'doc'; version: 1; content: (Paragraph | BulletList | Panel)[] };

const t = (text: string, ...marks: Mark[]): Text => (marks.length ? { type: 'text', text, marks } : { type: 'text', text });
const p = (...content: Text[]): Paragraph => ({ type: 'paragraph', content });
const ul = (items: Text[][]): BulletList => ({ type: 'bulletList', content: items.map((c) => ({ type: 'listItem', content: [p(...c)] })) });

const isUrl = (s: string): boolean => /^https?:\/\/\S+$/.test(s);
const linkOrText = (s: string): Text => (isUrl(s) ? t(s, { type: 'link', attrs: { href: s } }) : t(s));

const OUTCOME_PANEL = { SHIPPED: 'success', PARTIAL: 'warning', ABANDONED: 'note' } as const;

export const provenanceComment = (intent: Intent, debrief: Debrief, decisionTitles: Record<string, string> = {}): AdfDoc => {
  const who = intent.actor.kind === 'agent' ? `${intent.actor.agentName ?? 'Agent'}` : (intent.actor.displayName ?? 'Teammate');
  const onBehalf = intent.actor.kind === 'agent' && intent.actor.displayName ? ` on behalf of ${intent.actor.displayName}` : '';
  const history = intent.flagHistory.length ? intent.flagHistory : [{ at: intent.createdAt, flag: intent.flag }];

  const body: (Paragraph | BulletList)[] = [
    p(t('🏁 Pitwall debrief: ', { type: 'strong' }), t(`${debrief.outcome} by ${who}${onBehalf}`)),
    p(t('Plan: ', { type: 'strong' }), t(intent.plan)),
    p(t('What was done: ', { type: 'strong' }), t(debrief.summary)),
    p(t('Flags: ', { type: 'strong' }), t(history.map((h) => `${EMOJI[h.flag]} ${h.flag}`).join(' → '))),
  ];
  if (debrief.decisionsUsed.length) {
    body.push(p(t('Decisions relied on:', { type: 'strong' })));
    body.push(ul(debrief.decisionsUsed.map((id) => [linkOrText(decisionTitles[id] ? `${decisionTitles[id]} (${id})` : id)])));
  }
  if (debrief.links.length) {
    body.push(p(t('Links:', { type: 'strong' })));
    body.push(ul(debrief.links.map((l) => [linkOrText(l)])));
  }
  if (debrief.lessons.length) {
    body.push(p(t('Lessons (saved as Pit Notes):', { type: 'strong' })));
    body.push(ul(debrief.lessons.map((l) => [t(l)])));
  }
  body.push(p(t(`Intent ${intent.id}`, { type: 'code' })));
  return { type: 'doc', version: 1, content: [{ type: 'panel', attrs: { panelType: OUTCOME_PANEL[debrief.outcome] }, content: body }] };
};
