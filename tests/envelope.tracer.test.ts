import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import {
  envelopeErrorSchema,
  envelopeInvalidFallback,
  envelopeSuccessSchema,
  provenanceSchema,
  validateEnvelope,
} from "../src/core/envelope";
import { ERROR_CODES, domainError, errorOf } from "../src/core/errors";

const prov = {
  source: "https://example.test/dataset",
  edition_date: "2026-12-01",
  retrieved_at: "2026-12-29T00:00:00Z",
  dataset_version: "v42",
  status: "verified",
} as const;

describe("tracer: envelope spine", () => {
  it("missing source cannot claim verified; unverified needs no source", () => {
    const noSource = {
      edition_date: "2026-12-01",
      retrieved_at: "2026-12-29T00:00:00Z",
      dataset_version: "v42",
      status: "verified",
    };
    expect(provenanceSchema.safeParse(noSource).success).toBe(false);
    expect(
      provenanceSchema.safeParse({ ...noSource, status: "unverified" }).success,
    ).toBe(true);
    expect(provenanceSchema.safeParse(prov).success).toBe(true);
  });

  it("success envelope accepted with meta; bare payload and error shape rejected", () => {
    expect(
      envelopeSuccessSchema.safeParse({
        ok: true,
        result: { id: 1 },
        provenance: prov,
        meta: {},
      }).success,
    ).toBe(true);
    expect(
      envelopeSuccessSchema.safeParse({ ok: true, result: { id: 1 } }).success,
    ).toBe(false);
    expect(
      envelopeSuccessSchema.safeParse({
        ok: false,
        error: { code: "NOT_FOUND", message: "x", retryable: false },
        provenance: prov,
      }).success,
    ).toBe(false);
  });

  it("error envelope accepted", () => {
    expect(
      envelopeErrorSchema.safeParse({
        ok: false,
        error: { code: "NOT_FOUND", message: "absent", retryable: false },
        provenance: prov,
      }).success,
    ).toBe(true);
  });

  it("validateEnvelope returns failure instead of the envelope", () => {
    const good = { ok: true, result: null, provenance: prov, meta: {} };
    const parsed = validateEnvelope(envelopeSuccessSchema, good);
    if (!parsed.ok) throw new Error("expected acceptance");
    expect(parsed.value).toEqual(good);

    const bad = {
      ok: true,
      result: null,
      provenance: { ...prov, source: undefined, status: "verified" },
      meta: {},
    };
    const failed = validateEnvelope(envelopeSuccessSchema, bad);
    if (failed.ok) throw new Error("expected failure");
    expect(failed.reason.length).toBeGreaterThan(0);
  });

  it("fallback is a protocol-level ENVELOPE_INVALID body, never the failing envelope", () => {
    const fb = envelopeInvalidFallback("provenance.status=verified without source");
    expect(fb.code).toBe("ENVELOPE_INVALID");
    expect(typeof fb.message).toBe("string");
    expect(fb).not.toHaveProperty("ok");
    expect(fb).not.toHaveProperty("provenance");
    expect(fb).not.toHaveProperty("result");
    expect(JSON.stringify(fb)).not.toContain("v42");
  });

  it("exception mapping: fetch/timeout retryable SOURCE_UNAVAILABLE, input violation INVALID_INPUT, unmapped rethrows", () => {
    expect(errorOf(new TypeError("fetch failed"))).toEqual({
      code: "SOURCE_UNAVAILABLE",
      retryable: true,
    });
    expect(
      errorOf(Object.assign(new Error("aborted"), { name: "AbortError" })),
    ).toEqual({ code: "SOURCE_UNAVAILABLE", retryable: true });
    expect(
      errorOf(Object.assign(new Error("timed out"), { name: "TimeoutError" })),
    ).toEqual({ code: "SOURCE_UNAVAILABLE", retryable: true });
    expect(errorOf(new ZodError([]))).toEqual({
      code: "INVALID_INPUT",
      retryable: false,
    });
    expect(() => errorOf(new Error("boom"))).toThrow();
  });

  it("taxonomy registry is exactly the six codes, no mutation/consent codes", () => {
    expect([...ERROR_CODES].sort()).toEqual(
      [
        "INVALID_INPUT",
        "NOT_FOUND",
        "PAGINATION_OUT_OF_RANGE",
        "SOURCE_UNAVAILABLE",
        "STALE_DATASET",
        "ENVELOPE_INVALID",
      ].sort(),
    );
    expect(ERROR_CODES.every((c) => !/consent|approv|mutat/i.test(c))).toBe(
      true,
    );
  });

  it("domainError emits the envelope error shape and composes end to end", () => {
    const env = domainError("NOT_FOUND", "absent", prov);
    expect(env).toEqual({
      ok: false,
      error: { code: "NOT_FOUND", message: "absent", retryable: false },
      provenance: prov,
    });
    expect(envelopeErrorSchema.safeParse(env).success).toBe(true);

    const src = domainError("SOURCE_UNAVAILABLE", "origin down", prov);
    expect(src.error.retryable).toBe(true);

    const v = validateEnvelope(envelopeErrorSchema, env);
    expect(v.ok).toBe(true);

    const fail = validateEnvelope(envelopeSuccessSchema, {
      ok: true,
      result: null,
      provenance: { ...prov, source: undefined, status: "verified" },
      meta: {},
    });
    const fb = envelopeInvalidFallback(fail.ok ? "unexpected" : fail.reason);
    expect(fb.code).toBe("ENVELOPE_INVALID");
  });
});
