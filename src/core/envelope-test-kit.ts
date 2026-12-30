// Purpose: Pure-function assertions and fixtures for the envelope scenarios of add-stateless-mcp-envelope.
// Responsibilities: missing-source rejection, invalid-envelope fallback, dataset_version echo presence, error code mapping.
// Rationale: exported for the F6 conformance kit to assert envelope guarantees in-process, without a test runner.
import {
  envelopeErrorSchema,
  envelopeInvalidFallback,
  envelopeSuccessSchema,
  provenanceSchema,
  validateEnvelope,
} from "./envelope";
import { errorOf } from "./errors";

export type AssertionResult = { pass: boolean; detail?: string };

export function assertMissingSourceRejected(
  candidate: unknown,
): AssertionResult {
  const parsed = provenanceSchema.safeParse(candidate);
  return parsed.success
    ? { pass: false, detail: "provenanceSchema accepted the candidate" }
    : { pass: true };
}

const ENVELOPE_KEYS = ["ok", "result", "provenance", "meta", "error"] as const;

export function assertInvalidEnvelopeFallback(
  candidate: unknown,
): AssertionResult {
  const asSuccess = validateEnvelope(envelopeSuccessSchema, candidate);
  if (asSuccess.ok) {
    return { pass: false, detail: "candidate is a valid success envelope" };
  }
  const asError = validateEnvelope(envelopeErrorSchema, candidate);
  if (asError.ok) {
    return { pass: false, detail: "candidate is a valid error envelope" };
  }
  const fallback = envelopeInvalidFallback(asSuccess.reason);
  if (fallback.code !== "ENVELOPE_INVALID") {
    return { pass: false, detail: `fallback code is ${fallback.code}` };
  }
  const leaked = ENVELOPE_KEYS.filter((key) => key in fallback);
  if (leaked.length > 0) {
    return {
      pass: false,
      detail: `fallback carries envelope keys: ${leaked.join(",")}`,
    };
  }
  return { pass: true };
}

export function assertEchoPresence(envelope: unknown): AssertionResult {
  if (typeof envelope !== "object" || envelope === null) {
    return { pass: false, detail: "envelope is not an object" };
  }
  const result = (envelope as Record<string, unknown>).result;
  if (!Array.isArray(result)) return { pass: true };
  for (let i = 0; i < result.length; i++) {
    const item: unknown = result[i];
    if (typeof item !== "object" || item === null) {
      return { pass: false, detail: `result[${i}] is not an object` };
    }
    if (typeof (item as Record<string, unknown>).dataset_version !== "string") {
      return {
        pass: false,
        detail: `result[${i}] lacks a string dataset_version`,
      };
    }
  }
  return { pass: true };
}

export function assertCodeMapping(
  e: unknown,
  expected: { code: string; retryable: boolean },
): AssertionResult {
  let mapped: { code: string; retryable: boolean };
  try {
    mapped = errorOf(e);
  } catch {
    return { pass: false, detail: "errorOf rethrew the exception" };
  }
  if (mapped.code !== expected.code || mapped.retryable !== expected.retryable) {
    return {
      pass: false,
      detail: `errorOf gave ${mapped.code} retryable=${mapped.retryable}, expected ${expected.code} retryable=${expected.retryable}`,
    };
  }
  return { pass: true };
}

// Minimal literals; schemas derive the fixtures so kit data cannot drift from the contract.
const validProvenance = provenanceSchema.parse({
  source: "https://example.test/dataset",
  edition_date: "2026-12-01",
  retrieved_at: "2026-12-29T00:00:00Z",
  dataset_version: "v42",
  status: "verified",
});

export const fixtures = {
  validProvenance,
  validSuccessEnvelope: envelopeSuccessSchema.parse({
    ok: true,
    result: [{ id: "record-1", dataset_version: "v42" }],
    provenance: validProvenance,
    meta: {},
  }),
  validErrorEnvelope: envelopeErrorSchema.parse({
    ok: false,
    error: { code: "NOT_FOUND", message: "unknown record id", retryable: false },
    provenance: validProvenance,
  }),
  invalidProvenance: {
    edition_date: "2026-12-01",
    retrieved_at: "2026-12-29T00:00:00Z",
    dataset_version: "v42",
    status: "verified",
  },
} as const;
