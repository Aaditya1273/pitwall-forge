import React, { useEffect, useState } from 'react';
import { invoke } from '@forge/bridge';
import ForgeReconciler, { Button, CodeBlock, Heading, Inline, Label, Link, SectionMessage, Stack, Text, Textfield } from '@forge/react';
import type { Settings } from '../data/store';
import { ErrorBox, Loading, Section, useResolver } from './shared';

interface SettingsRes { ok: true; settings: Settings; mcpUrl: string }
interface HealthRes {
  ok: true;
  siteUrl: string;
  mcpUrl: string;
  teamworkGraph: { ok: boolean; detail: string };
  confluence: { reachable: boolean; decisions: number; needsFormat: { id: string; title: string; url: string; problems: string[] }[] };
}

const Check = ({ ok, label, detail }: { ok: boolean; label: string; detail: string }) => (
  <Text>{`${ok ? '✅' : '⚠️'} ${label}: ${detail}`}</Text>
);

const Health = () => {
  const { result, reload } = useResolver<HealthRes>('health');
  if (result.state === 'loading') return <Loading label="Running health checks…" />;
  if (result.state === 'error') return <ErrorBox failure={result.failure} />;
  const h = result.data;
  return (
    <Stack space="space.100">
      <Check ok={!!h.siteUrl} label="Jira site" detail={h.siteUrl || 'not detected'} />
      <Check ok={h.teamworkGraph.ok} label="Teamwork Graph" detail={h.teamworkGraph.detail} />
      <Check ok={h.confluence.reachable} label="Confluence decisions" detail={h.confluence.reachable ? `${h.confluence.decisions} parsed` : 'unreachable (is Confluence installed and the app allowed to use it?)'} />
      {h.confluence.needsFormat.map((p) => (
        <Text key={p.id}>
          {'⚠️ Needs format: '}
          <Link href={p.url} openNewTab>
            {p.title}
          </Link>
          {` (${p.problems.join('; ')})`}
        </Text>
      ))}
      <Button onClick={() => void reload()}>Re-run checks</Button>
    </Stack>
  );
};

const App = () => {
  const { result } = useResolver<SettingsRes>('settings');
  const [label, setLabel] = useState('');
  const [lease, setLease] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (result.state === 'ready') {
      setLabel(result.data.settings.decisionLabel);
      setLease(String(result.data.settings.leaseHours));
    }
  }, [result]);

  if (result.state === 'loading') return <Loading label="Loading settings…" />;
  if (result.state === 'error') return <ErrorBox failure={result.failure} />;

  const save = async () => {
    setSaving(true);
    setMessage(null);
    const res = (await invoke('saveSettings', { decisionLabel: label, leaseHours: Number(lease) })) as { ok: boolean; message?: string };
    setSaving(false);
    setMessage(res.ok ? { ok: true, text: 'Settings saved.' } : { ok: false, text: res.message ?? 'Could not save settings.' });
  };

  const mcpUrl = result.data.mcpUrl;
  return (
    <Stack space="space.400">
      <Heading size="large">Pitwall settings</Heading>

      <Section title="Decisions and leases">
        <Label labelFor="label">Confluence label that marks decision pages</Label>
        <Textfield id="label" value={label} onChange={(e) => setLabel(e.target.value)} />
        <Label labelFor="lease">Check-in lease (hours before an idle check-in expires)</Label>
        <Textfield id="lease" type="number" value={lease} onChange={(e) => setLease(e.target.value)} />
        <Inline space="space.100" alignBlock="center">
          <Button appearance="primary" isDisabled={saving} onClick={() => void save()}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
          {message ? <Text>{`${message.ok ? '✅' : '⚠️'} ${message.text}`}</Text> : null}
        </Inline>
      </Section>

      <Section title="Connect coding agents (MCP)">
        <SectionMessage appearance="information" title="One-time admin step">
          <Text>
            External MCP access is off by default. In admin.atlassian.com go to Apps → Sites → your site → Connected apps → Pitwall, and turn on its tools.
          </Text>
        </SectionMessage>
        <Text>Claude Code:</Text>
        <CodeBlock language="bash" text={`claude mcp add --transport http pitwall ${mcpUrl}`} />
        <Text>Cursor (~/.cursor/mcp.json):</Text>
        <CodeBlock language="json" text={JSON.stringify({ mcpServers: { pitwall: { url: mcpUrl } } }, null, 2)} />
      </Section>

      <Section title="Health">
        <Health />
      </Section>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
