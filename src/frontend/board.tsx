import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Box, EmptyState, Heading, Inline, Label, Link, Select, Stack, Text, User, xcss } from '@forge/react';
import type { board as boardFn } from '../service';
import type { Project } from '../data/jira';
import type { Severity } from '../domain/types';
import { ErrorBox, FlagPill, Loading, ago, cardStyle, until, useResolver } from './shared';

type Board = Awaited<ReturnType<typeof boardFn>>;
const LANES: { flag: Severity; title: string; hint: string }[] = [
  { flag: 'RED', title: 'Red', hint: 'Touches an unacknowledged decision' },
  { flag: 'BLUE', title: 'Blue', hint: 'Must yield to higher-priority work' },
  { flag: 'YELLOW', title: 'Yellow', hint: 'Overlaps with someone else' },
  { flag: 'GREEN', title: 'Green', hint: 'Clear' },
];

const laneStyle = xcss({ width: '25%', minWidth: '200px', padding: 'space.100', backgroundColor: 'color.background.neutral.subtle', borderRadius: 'border.radius' });

const Lanes = ({ projectKey }: { projectKey: string }) => {
  const { result } = useResolver<Board>('board', { projectKey }, 30_000);
  if (result.state === 'loading') return <Loading label="Loading the board…" />;
  if (result.state === 'error') return <ErrorBox failure={result.failure} />;
  const b = result.data;
  const total = Object.values(b.counts).reduce((a, c) => a + c, 0);
  return (
    <Stack space="space.300">
      <Text size="small">{`${total} active check-in${total === 1 ? '' : 's'} · refreshed ${ago(b.generatedAt)} · auto-refreshes every 30s`}</Text>
      <Inline space="space.150" alignBlock="start">
        {LANES.map((lane) => (
          <Box key={lane.flag} xcss={laneStyle}>
            <Stack space="space.100">
              <Inline space="space.100" alignBlock="center">
                <FlagPill flag={lane.flag} short />
                <Text weight="bold">{String(b.lanes[lane.flag].length)}</Text>
              </Inline>
              <Text size="small">{lane.hint}</Text>
              {b.lanes[lane.flag].map((c) => (
                <Box key={c.intentId} xcss={cardStyle}>
                  <Stack space="space.075">
                    <Inline space="space.075" alignBlock="center" shouldWrap>
                      <Link href={`/browse/${c.issueKey}`}>{c.issueKey}</Link>
                      <Text weight="medium">{c.actor.agentName ?? 'teammate'}</Text>
                    </Inline>
                    <User accountId={c.actor.accountId} />
                    <Text size="small">{c.plan}</Text>
                    {c.topFinding ? <Text size="small">{c.topFinding}</Text> : null}
                    <Text size="small">{`${ago(c.createdAt)} · ${until(c.leaseExpiresAt)}`}</Text>
                  </Stack>
                </Box>
              ))}
            </Stack>
          </Box>
        ))}
      </Inline>
      <Stack space="space.100">
        <Heading size="small">Shipped in the last 24h</Heading>
        {b.shippedLast24h.length ? (
          b.shippedLast24h.map((s) => (
            <Inline key={s.intentId} space="space.100" alignBlock="center" shouldWrap>
              <Text size="small">{ago(s.createdAt)}</Text>
              <Link href={`/browse/${s.issueKey}`}>{s.issueKey}</Link>
              <Text weight="medium">{s.outcome}</Text>
              <Text size="small">{s.summary}</Text>
            </Inline>
          ))
        ) : (
          <Text size="small">No debriefs yet today.</Text>
        )}
      </Stack>
    </Stack>
  );
};

const App = () => {
  const { result } = useResolver<Project[]>('projects');
  const [projectKey, setProjectKey] = useState<string | null>(null);
  useEffect(() => {
    if (result.state === 'ready' && !projectKey && result.data[0]) setProjectKey(result.data[0].key);
  }, [result, projectKey]);

  return (
    <Stack space="space.300">
      <Stack space="space.050">
        <Heading size="large">Pitwall board</Heading>
        <Text>Race control for people and AI agents: who is working where, and what is flagged.</Text>
      </Stack>
      {result.state === 'loading' ? <Loading label="Loading projects…" /> : null}
      {result.state === 'error' ? <ErrorBox failure={result.failure} /> : null}
      {result.state === 'ready' && !result.data.length ? (
        <EmptyState header="No Jira projects you can see" description="Ask an admin for access to a project, then come back." />
      ) : null}
      {result.state === 'ready' && result.data.length ? (
        <Box xcss={xcss({ maxWidth: '320px' })}>
          <Label labelFor="project">Project</Label>
          <Select
            inputId="project"
            options={result.data.map((p) => ({ label: `${p.name} (${p.key})`, value: p.key }))}
            value={result.data.filter((p) => p.key === projectKey).map((p) => ({ label: `${p.name} (${p.key})`, value: p.key }))[0]}
            onChange={(o: { value: string } | null) => setProjectKey(o?.value ?? null)}
          />
        </Box>
      ) : null}
      {projectKey ? <Lanes projectKey={projectKey} /> : null}
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
