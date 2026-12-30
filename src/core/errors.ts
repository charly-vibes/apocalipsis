// Purpose: Domain error taxonomy and exception-to-envelope mapping.
// Responsibilities: canonical error codes, errorOf classification, domainError envelope construction.
// Rationale: centralizes error classes so retryability and codes stay consistent across features.
import { ZodError } from "zod";
import type { ErrorEnvelope, Provenance } from "./envelope";

export const ERROR_CODES = [
  "NOT_FOUND",
  "INVALID_INPUT",
  "SOURCE_UNAVAILABLE",
  "STALE_DATASET",
  "PAGINATION_OUT_OF_RANGE",
  "ENVELOPE_INVALID",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

const RETRYABLE_BY_CODE: Record<ErrorCode, boolean> = {
  NOT_FOUND: false,
  INVALID_INPUT: false,
  SOURCE_UNAVAILABLE: true,
  STALE_DATASET: false,
  PAGINATION_OUT_OF_RANGE: false,
  ENVELOPE_INVALID: false,
};

export function errorOf(e: unknown): { code: ErrorCode; retryable: boolean } {
  if (e instanceof TypeError) {
    return { code: "SOURCE_UNAVAILABLE", retryable: true };
  }
  if (e instanceof Error && e.name === "AbortError") {
    return { code: "SOURCE_UNAVAILABLE", retryable: true };
  }
  if (e instanceof Error && e.name === "TimeoutError") {
    return { code: "SOURCE_UNAVAILABLE", retryable: true };
  }
  if (e instanceof ZodError) {
    return { code: "INVALID_INPUT", retryable: false };
  }
  throw e;
}

export function domainError(
  code: ErrorCode,
  message: string,
  provenance: Provenance,
): ErrorEnvelope {
  return {
    ok: false,
    error: { code, message, retryable: RETRYABLE_BY_CODE[code] },
    provenance,
  };
}
