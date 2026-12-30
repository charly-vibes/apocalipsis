import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import {
  envelopeErrorSchema,
  envelopeSuccessSchema,
  provenanceSchema,
} from "../src/core/envelope";
import {
  assertCodeMapping,
  assertEchoPresence,
  assertInvalidEnvelopeFallback,
  assertMissingSourceRejected,
  fixtures,
} from "../src/core/envelope-test-kit";

describe("kit: fixtures are schema-consistent", () => {
  it("valid fixtures parse against the envelope schemas; invalidProvenance is rejected", () => {
    expect(provenanceSchema.safeParse(fixtures.validProvenance).success).toBe(
      true,
    );
    expect(
      envelopeSuccessSchema.safeParse(fixtures.validSuccessEnvelope).success,
    ).toBe(true);
    expect(
      envelopeErrorSchema.safeParse(fixtures.validErrorEnvelope).success,
    ).toBe(true);
    expect(provenanceSchema.safeParse(fixtures.invalidProvenance).success).toBe(
      false,
    );
  });
});

describe("kit: assertMissingSourceRejected", () => {
  it("passes when verified-without-source is rejected, fails when accepted", () => {
    expect(
      assertMissingSourceRejected(fixtures.invalidProvenance).pass,
    ).toBe(true);
    const accepted = assertMissingSourceRejected(fixtures.validProvenance);
    expect(accepted.pass).toBe(false);
    expect(typeof accepted.detail).toBe("string");
  });
});

describe("kit: assertInvalidEnvelopeFallback", () => {
  it("passes for schema-violating candidates, fails for valid envelopes", () => {
    expect(assertInvalidEnvelopeFallback({ ok: true }).pass).toBe(true);
    expect(
      assertInvalidEnvelopeFallback({
        ok: "yes",
        result: null,
        provenance: fixtures.invalidProvenance,
        meta: {},
      }).pass,
    ).toBe(true);
    expect(
      assertInvalidEnvelopeFallback(fixtures.validSuccessEnvelope).pass,
    ).toBe(false);
    expect(
      assertInvalidEnvelopeFallback(fixtures.validErrorEnvelope).pass,
    ).toBe(false);
  });
});

describe("kit: assertEchoPresence", () => {
  it("passes on stamped list results, fails when the dataset_version echo is absent", () => {
    expect(assertEchoPresence(fixtures.validSuccessEnvelope).pass).toBe(true);
    const absent = assertEchoPresence({
      ...fixtures.validSuccessEnvelope,
      result: [{ id: "record-1" }],
    });
    expect(absent.pass).toBe(false);
    expect(absent.detail).toContain("dataset_version");
    expect(
      assertEchoPresence({
        ...fixtures.validSuccessEnvelope,
        result: { id: "record-1", dataset_version: "v42" },
      }).pass,
    ).toBe(true);
  });
});

describe("kit: assertCodeMapping", () => {
  it("passes on the expected mapping, fails on mismatch, and never throws for unmapped errors", () => {
    const zodError = new ZodError([]);
    expect(
      assertCodeMapping(zodError, {
        code: "INVALID_INPUT",
        retryable: false,
      }).pass,
    ).toBe(true);
    expect(
      assertCodeMapping(zodError, { code: "NOT_FOUND", retryable: false }).pass,
    ).toBe(false);
    expect(
      assertCodeMapping(new TypeError("fetch failed"), {
        code: "SOURCE_UNAVAILABLE",
        retryable: true,
      }).pass,
    ).toBe(true);
    const unmapped = new RangeError("not in the taxonomy");
    expect(() =>
      assertCodeMapping(unmapped, { code: "INVALID_INPUT", retryable: false }),
    ).not.toThrow();
    expect(
      assertCodeMapping(unmapped, { code: "INVALID_INPUT", retryable: false })
        .pass,
    ).toBe(false);
  });
});
