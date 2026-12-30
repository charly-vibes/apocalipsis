// Purpose: Deterministic offset/limit paging with a hard cap, plus list-envelope composition.
// Responsibilities: pageItems pure paging (clamps vs INVALID_INPUT), pagedEnvelope composing withItemEcho + pagination meta, replayDeterministic envelope comparison.
// Rationale: pure paging keeps list tools conformance-testable; meta {total, offset, hasMore} alone tells consumers whether a page was bounded.
import {
  withItemEcho,
  type ErrorEnvelope,
  type Provenance,
  type SuccessEnvelope,
} from "./envelope";
import { domainError } from "./errors";

export type PageOpts = { offset: number; limit: number; cap: number };

export type PageMeta = { total: number; offset: number; hasMore: boolean };

export type PageResult<T> =
  | { ok: true; page: T[]; meta: PageMeta }
  | {
      ok: false;
      error: { code: "INVALID_INPUT"; message: string; retryable: false };
    };

function invalidInput(message: string): PageResult<never> {
  return {
    ok: false,
    error: { code: "INVALID_INPUT", message, retryable: false },
  };
}

// Shape violations are INVALID_INPUT; range overflow clamps and echoes in meta.
export function pageItems<T>(
  items: readonly T[],
  opts: PageOpts,
): PageResult<T> {
  const { offset, limit, cap } = opts;
  if (!Number.isInteger(offset) || offset < 0) {
    return invalidInput(`offset must be a non-negative integer, got ${offset}`);
  }
  if (!Number.isInteger(limit) || limit < 1) {
    return invalidInput(`limit must be a positive integer, got ${limit}`);
  }
  const total = items.length;
  const clampedOffset = Math.min(offset, total);
  const clampedLimit = Math.min(limit, cap);
  const page = items.slice(clampedOffset, clampedOffset + clampedLimit);
  return {
    ok: true,
    page,
    meta: {
      total,
      offset: clampedOffset,
      hasMore: clampedOffset + page.length < total,
    },
  };
}

// Malformed input surfaces the taxonomy domain error rather than a silent empty page.
export function pagedEnvelope<T extends Record<string, unknown>>(
  items: readonly T[],
  provenance: Provenance,
  opts: PageOpts,
): SuccessEnvelope | ErrorEnvelope {
  const page = pageItems(items, opts);
  if (!page.ok) {
    return domainError(page.error.code, page.error.message, provenance);
  }
  return {
    ok: true,
    result: { items: withItemEcho(page.page, provenance) },
    provenance,
    meta: page.meta,
  };
}

// Byte-identical replay excluding wall-clock provenance.retrieved_at (F6 groundwork).
export function replayDeterministic(
  a: SuccessEnvelope,
  b: SuccessEnvelope,
): boolean {
  const stable = (env: SuccessEnvelope): string =>
    JSON.stringify({ ...env, provenance: { ...env.provenance, retrieved_at: "" } });
  return stable(a) === stable(b);
}
