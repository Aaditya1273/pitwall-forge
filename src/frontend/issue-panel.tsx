import React from 'react';
import ForgeReconciler, { Box, EmptyState, Inline, Link, Stack, Text, User } from '@forge/react';
import type { context as contextFn } from '../service';
import { FlagPill, ErrorBox, GraphTag, Loading, PartialNote, Section, ago, cardStyle, until, useResolver } from './shared';
import type { Severity } from '../domain/types';

type Ctx = Awaited<ReturnType<typeof contextFn>>;
const RANK: Record<Severity, number> = { GREEN: 0, YELLOW: 1, BLUE: 2, RED: 3 };

const App = () => {
  const { result } = useResolver<Ctx>('issuePanel', undefined, 30_000);
  if (result.state === 'loading') return <Loading label="Reading race control…" />;
  if (result.state === 'error') return <ErrorBox failure={result.failure} />;
  const d = result.data;
  const worst = d.activeCheckins.reduce<Severity | null>((w, c) => (!w || RANK[c.flag] > RANK[w] ? c.flag : w), null);
  const empty = !d.activeCheckins.length && !d.provenance.length && !d.decisions.length;

  if (empty) {
    return (
      <EmptyState
        header="No agents or check-ins on this issue yet"
        description="When a coding agent checks in through Pitwall's MCP tools, its flag, the decisions it touches and its debrief show up here."
      />
    );
  }

  return (
    <Stack space="space.200">
      <Inline space="space.100" alignBlock="center">
        {worst ? <FlagPill flag={worst} /> : <Text>No active check-ins</Text>}
        {worst ? <Text size="small">{d.activeCheckins.length} active</Text> : null}
      </Inline>
      <PartialNote partial={d.contextPartial} />

      {d.activeCheckins.length ? (
        <Section title="Active check-ins">
          {d.activeCheckins.map((c) => (
            <Box key={c.intentId} xcss={cardStyle}>
              <Stack space="space.075">
                <Inline space="space.100" alignBlock="center" shouldWrap>
                  <FlagPill flag={c.flag} short />
                  <Text weight="medium">{c.actor.agentName ?? 'teammate'}</Text>
                  <Text size="small">for</Text>
                  <User accountId={c.actor.accountId} />
                  <Text size="small">· {until(c.leaseExpiresAt)}</Text>
                </Inline>
                <Text>{c.plan}</Text>
                {c.findings.map((f, i) => (
                  <Stack key={i} space="space.050">
                    <Text>
                      <FlagPill flag={f.severity} short /> {f.message}
                    </Text>
                    {f.evidence.map((e) => (
                      <Link key={e.id} href={e.url} openNewTab>
                        {e.title}
                      </Link>
                    ))}
                    {f.requiredAction ? <Text size="small">Next: {f.requiredAction}</Text> : null}
                  </Stack>
                ))}
              </Stack>
            </Box>
          ))}
        </Section>
      ) : null}

      {d.decisions.length ? (
        <Section title="Decisions governing this work">
          {d.decisions.map((dec) => (
            <Stack key={dec.id} space="space.025">
              <Inline space="space.100" alignBlock="center">
                <Link href={dec.url} openNewTab>
                  {dec.title}
                </Link>
                {dec.status === 'SUPERSEDED' ? <Text size="small">(superseded)</Text> : null}
              </Inline>
              <Text size="small">{dec.statement}</Text>
            </Stack>
          ))}
        </Section>
      ) : null}

      {d.owners.length ? (
        <Section title="Owners">
          {d.owners.map((o) => (
            <Inline key={o.accountId} space="space.100" alignBlock="center" shouldWrap>
              <User accountId={o.accountId} />
              <Text size="small">{o.role}</Text>
              {o.teams.length ? <Text size="small">· {o.teams.join(', ')}</Text> : null}
              {o.source === 'teamwork-graph' ? <GraphTag /> : null}
            </Inline>
          ))}
        </Section>
      ) : null}

      {d.linkedWork.length ? (
        <Section title="Linked development work">
          <Inline space="space.100" alignBlock="center" shouldWrap>
            {d.linkedWork.map((w) => (
              <Text key={w.id || w.title}>{`${w.kind}: ${w.title}`}</Text>
            ))}
            <GraphTag />
          </Inline>
        </Section>
      ) : null}

      {d.pitNotes.length ? (
        <Section title="Pit notes for this scope">
          {d.pitNotes.map((n, i) => (
            <Text key={i}>{`• ${n.lesson} (×${n.helpfulCount})`}</Text>
          ))}
        </Section>
      ) : null}

      {d.provenance.length ? (
        <Section title="Provenance">
          {d.provenance.map((p) => (
            <Stack key={p.intentId} space="space.025">
              <Inline space="space.075" alignBlock="center" shouldWrap>
                <Text size="small">{ago(p.createdAt)}</Text>
                <Text weight="medium">{p.actor.agentName ?? 'teammate'}</Text>
                <Text size="small">{p.flags.join(' → ') || '—'}</Text>
                <Text size="small">· {p.debrief?.outcome ?? p.status}</Text>
              </Inline>
              {p.debrief?.summary ? <Text size="small">{p.debrief.summary}</Text> : null}
            </Stack>
          ))}
        </Section>
      ) : null}
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
