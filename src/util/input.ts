import { z } from 'zod';

/**
 * Rovo/MCP tool inputs arrive as strings. Lists may be a JSON array, a comma/newline
 * separated string, or (from direct invocations) a real array.
 */
export const parseList = (v: unknown): string[] => {
  if (v === undefined || v === null || v === '') return [];
  if (Array.isArray(v)) return v.map(String).map((s) => s.trim()).filter(Boolean);
  const s = String(v).trim();
  if (s.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(s);
      if (Array.isArray(parsed)) return parseList(parsed);
    } catch {
      // not JSON: fall through to delimiter split
    }
  }
  return s
    .split(/\r?\n|,/)
    .map((x) => x.trim().replace(/^["'`]|["'`]$/g, ''))
    .filter(Boolean);
};

const listOf = (max: number, maxLen: number) => z.preprocess(parseList, z.array(z.string().max(maxLen)).max(max));

export const list = (max: number, maxLen = 300) => listOf(max, maxLen).default([]);

/** Like list() but stays undefined when omitted, so updates can tell "not sent" from "cleared". */
export const optionalList = (max: number, maxLen = 300) => listOf(max, maxLen).optional();

export const ISSUE_KEY = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z][A-Z0-9_]{0,9}-\d{1,9}$/, 'Expected a Jira issue key like PROJ-123');
