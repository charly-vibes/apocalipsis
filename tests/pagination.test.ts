// Purpose: Contract tests for bounded pagination (spec: bounded-pagination).
// Responsibilities: cap clamping, exact meta boundaries, empty/offset clamps, INVALID_INPUT guards, envelope composition, replay determinism.
// Rationale: paging must be deterministic per dataset version; these pin the exact contract ahead of implementation.
import { describe, expect, it } from "vitest";
import {
  envelopeErrorSchema,
  envelopeSuccessSchema,
  validateEnvelope,
  type ErrorEnvelope,
  type SuccessEnvelope,
} from "../src/core/envelope";
import {
  pageItems,
  pagedEnvelope,
  replayDeterministic,
} from "../src/core/pagination";

const prov = {
  source: "https://example.test/dataset",
  edition_date: "2026-12-01",
  retrieved_at: "2026-12-29T00:00:00Z",
  dataset_version: "v42",
  status: "verified",
} as const;

const letters = ["a", "b", "c", "d", "e"] as const;
const records = [{ id: "a" }, { id: "b" }, { id: "c" }];

function expectSuccess(env: SuccessEnvelope | ErrorEnvelope): SuccessEnvelope {
  if (!env.ok) throw new Error(`expected success envelope, got ${env.error.code}`);
  return env;
}

describe("pagination: pageItems", () => {
  it("caps oversized limits at cap with hasMore against true total", () => {
    expect(pageItems(letters, { offset: 0, limit: 50, cap: 3 })).toEqual({
      ok: true,
      page: ["a", "b", "c"],
      meta: { total: 5, offset: 0, hasMore: true },
    });
  });

  it("hasMore flips exactly at total", () => {
    const exact = pageItems(letters, { offset: 2, limit: 3, cap: 10 });
    expect(exact).toEqual({
      ok: true,
      page: ["c", "d", "e"],
      meta: { total: 5, offset: 2, hasMore: false },
    });
    const short = pageItems(letters, { offset: 0, limit: 4, cap: 10 });
    expect(short.ok && short.meta.hasMore).toBe(true);
  });

  it("empty dataset yields {total:0, offset:0, hasMore:false}", () => {
    expect(pageItems([], { offset: 0, limit: 5, cap: 10 })).toEqual({
      ok: true,
      page: [],
      meta: { total: 0, offset: 0, hasMore: false },
    });
  });

  it("offset past total clamps to total and echoes the clamped offset", () => {
    expect(pageItems(letters, { offset: 99, limit: 5, cap: 10 })).toEqual({
      ok: true,
      page: [],
      meta: { total: 5, offset: 5, hasMore: false },
    });
  });

  it("malformed offset/limit is INVALID_INPUT retryable:false, distinct from range clamp", () => {
    const malformed = [
      { offset: -1, limit: 5, cap: 10 },
      { offset: 1.5, limit: 5, cap: 10 },
      { offset: 0, limit: 0, cap: 10 },
      { offset: 0, limit: -2, cap: 10 },
      { offset: 0, limit: 2.5, cap: 10 },
    ];
    for (const opts of malformed) {
      const r = pageItems(letters, opts);
      expect(r.ok).toBe(false);
      if (!r.ok) {
        expect(r.error.code).toBe("INVALID_INPUT");
        expect(r.error.retryable).toBe(false);
      }
    }
    expect(pageItems(letters, { offset: 99, limit: 5, cap: 10 }).ok).toBe(true);
  });
});

describe("pagination: pagedEnvelope", () => {
  it("composes item echo, pagination meta, and full provenance", () => {
    const env = expectSuccess(pagedEnvelope(records, prov, { offset: 1, limit: 2, cap: 10 }));
    expect(env.result).toEqual({
      items: [
        { id: "b", dataset_version: "v42" },
        { id: "c", dataset_version: "v42" },
      ],
    });
    expect(env.meta).toEqual({ total: 3, offset: 1, hasMore: false });
    expect(env.provenance).toEqual(prov);
    expect(validateEnvelope(envelopeSuccessSchema, env).ok).toBe(true);
  });

  it("propagates malformed input as a taxonomy INVALID_INPUT error envelope", () => {
    const env = pagedEnvelope(records, prov, { offset: -1, limit: 2, cap: 10 });
    expect(env.ok).toBe(false);
    if (!env.ok) {
      expect(env.error.code).toBe("INVALID_INPUT");
      expect(env.error.retryable).toBe(false);
      expect(env.provenance).toEqual(prov);
    }
    expect(validateEnvelope(envelopeErrorSchema, env).ok).toBe(true);
  });
});

describe("pagination: replayDeterministic", () => {
  const req = { offset: 0, limit: 2, cap: 10 } as const;

  it("same request twice against the same version is byte-identical", () => {
    const a = expectSuccess(pagedEnvelope(records, prov, req));
    const b = expectSuccess(pagedEnvelope(records, prov, req));
    expect(replayDeterministic(a, b)).toBe(true);
  });

  it("is false when the result differs", () => {
    const a = expectSuccess(pagedEnvelope(records, prov, req));
    const b = expectSuccess(pagedEnvelope(records, prov, { ...req, offset: 1 }));
    expect(replayDeterministic(a, b)).toBe(false);
  });

  it("ignores retrieved_at differences", () => {
    const a = expectSuccess(pagedEnvelope(records, prov, req));
    const later = { ...prov, retrieved_at: "2027-01-01T00:00:00Z" };
    const b = expectSuccess(pagedEnvelope(records, later, req));
    expect(replayDeterministic(a, b)).toBe(true);
  });
});
