import React, { useCallback, useEffect, useState } from 'react';
import { invoke } from '@forge/bridge';
import { Box, Inline, Lozenge, SectionMessage, Spinner, Stack, Tag, Text, xcss } from '@forge/react';
import type { Severity } from '../domain/types';

/** Flag pill: colour + emoji + text, never colour alone. */
const APPEARANCE: Record<Severity, 'removed' | 'inprogress' | 'moved' | 'success'> = { RED: 'removed', BLUE: 'inprogress', YELLOW: 'moved', GREEN: 'success' };
const EMOJI: Record<Severity, string> = { RED: '🔴', BLUE: '🔵', YELLOW: '🟡', GREEN: '🟢' };
const LABEL: Record<Severity, string> = { RED: 'Red: decision conflict', BLUE: 'Blue: yield', YELLOW: 'Yellow: overlap', GREEN: 'Green: clear' };

export const FlagPill = ({ flag, short = false }: { flag: Severity; short?: boolean }) => (
  <Lozenge appearance={APPEARANCE[flag]} isBold>
    {`${EMOJI[flag]} ${short ? flag : LABEL[flag]}`}
  </Lozenge>
);

export const GraphTag = () => <Tag text="via Teamwork Graph" color="purpleLight" />;

export const cardStyle = xcss({
  padding: 'space.150',
  borderColor: 'color.border',
  borderWidth: 'border.width',
  borderStyle: 'solid',
  borderRadius: 'border.radius',
  backgroundColor: 'elevation.surface.raised',
});

export const ago = (iso: string): string => {
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const h = Math.round(mins / 60);
  return h < 48 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
};

export const until = (iso: string): string => {
  const mins = Math.round((Date.parse(iso) - Date.now()) / 60_000);
  if (mins <= 0) return 'lease expired';
  return mins < 60 ? `lease ${mins}m left` : `lease ${Math.round(mins / 60)}h left`;
};

type Failure = { ok: false; code: string; message: string; hint?: string; correlationId?: string };
export type Loaded<T> = { state: 'loading' } | { state: 'error'; failure: Failure } | { state: 'ready'; data: T };

/** invoke() a resolver, normalising transport errors and typed failures into one state. */
export const useResolver = <T,>(name: string, payload?: Record<string, unknown>, refreshMs?: number) => {
  const [result, setResult] = useState<Loaded<T>>({ state: 'loading' });
  const key = JSON.stringify(payload ?? {});
  const load = useCallback(async () => {
    try {
      const data = (await invoke(name, payload)) as T | Failure;
      if (data && typeof data === 'object' && 'ok' in data && data.ok === false) setResult({ state: 'error', failure: data });
      else setResult({ state: 'ready', data: data as T });
    } catch (e) {
      setResult({ state: 'error', failure: { ok: false, code: 'NETWORK', message: e instanceof Error ? e.message : 'Could not reach Pitwall.' } });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, key]);
  useEffect(() => {
    setResult({ state: 'loading' });
    void load();
    if (!refreshMs) return undefined;
    const t = setInterval(() => void load(), refreshMs);
    return () => clearInterval(t);
  }, [load, refreshMs]);
  return { result, reload: load };
};

export const Loading = ({ label }: { label: string }) => (
  <Inline space="space.100" alignBlock="center">
    <Spinner size="small" label={label} />
    <Text>{label}</Text>
  </Inline>
);

export const ErrorBox = ({ failure }: { failure: Failure }) => (
  <SectionMessage appearance="error" title="Pitwall couldn't load this">
    <Text>{failure.message}</Text>
    {failure.hint ? <Text>{failure.hint}</Text> : null}
    {failure.correlationId ? <Text size="small">Reference: {failure.correlationId}</Text> : null}
  </SectionMessage>
);

export const PartialNote = ({ partial }: { partial: boolean }) =>
  partial ? (
    <SectionMessage appearance="warning">
      <Text>Some context was unavailable (Confluence or Teamwork Graph). Flags are based on what Pitwall could read.</Text>
    </SectionMessage>
  ) : null;

export const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <Stack space="space.100">
    <Text weight="bold">{title}</Text>
    {children}
  </Stack>
);

export { Box };
