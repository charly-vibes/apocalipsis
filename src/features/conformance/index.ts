// Purpose: Conformance kit entrypoint (spec: conformance-matrix) — versioned matrix composer, dataset integrity helper, report formatting.
// Responsibilities: MATRIX_VERSION, CANONICAL_ORDER, runConformance full-corpus composer; verifyDatasetIntegrity sha256↔served-bytes check; formatReport named-case report.
// Rationale: SDK-free and test-runner-free — the vitest adapter (expectConformant) lives in the consumer's test
// suite and drives failures through formatReport, keeping this module importable from any CI without vitest.
import type { DatasetSource } from "../../core/datasets";
import {
  caseConcurrentReads,
  caseDatasetReplacement,
  caseEnvelopeInvalidFallback,
  caseInvalidInput,
  caseMissingSourceNotVerified,
  caseReconnect,
  caseReplay,
  caseUnknownId,
  type CaseFn,
  type CaseResult,
  type ConformanceHandle,
} from "./cases";

export {
  caseConcurrentReads,
  caseDatasetReplacement,
  caseEnvelopeInvalidFallback,
  caseInvalidInput,
  caseMissingSourceNotVerified,
  caseReconnect,
  caseReplay,
  caseUnknownId,
  type CallOutcome,
  type CaseFn,
  type CaseResult,
  type ConformanceHandle,
  type ToolListing,
} from "./cases";

// Semver of the corpus itself: a conformance result names it, so green/red stays reproducible across time.
export const MATRIX_VERSION = "1.0.0";

// Canonical corpus order. caseDatasetReplacement mutates the handle's fixture slot, so it runs late; reconnect closes the run.
export const CANONICAL_ORDER: readonly CaseFn[] = [
  caseUnknownId,
  caseInvalidInput,
  caseMissingSourceNotVerified,
  caseReplay,
  caseConcurrentReads,
  caseEnvelopeInvalidFallback,
  caseDatasetReplacement,
  caseReconnect,
];

export type ConformanceReport = { matrixVersion: string; results: CaseResult[] };

// Full corpus, every case, never first-error: cases are non-throwing by construction (defineCase).
export async function runConformance(
  handle: ConformanceHandle,
): Promise<ConformanceReport> {
  const results: CaseResult[] = [];
  for (const run of CANONICAL_ORDER) results.push(await run(handle));
  return { matrixVersion: MATRIX_VERSION, results };
}

export type IntegrityResult =
  | { ok: true; dataset: string; sha256: string }
  | { ok: false; dataset: string; expected: string; actual: string };

// Bundled convention (pinned): a bundled source's served bytes are the canonical JSON bytes —
// TextEncoder over JSON.stringify(content) with default spacing. Publish-time hashes must use the
// same recipe; r2 sources hash the raw stored bytes. Pull-based: consumer CI calls this, request paths never do.
export async function verifyDatasetIntegrity(
  source: DatasetSource,
): Promise<IntegrityResult> {
  const bytes =
    source.kind === "bundled"
      ? new TextEncoder().encode(JSON.stringify(source.content))
      : await r2Bytes(source);
  const actual = await sha256Hex(bytes);
  const expected = source.manifest.sha256;
  return actual === expected
    ? { ok: true, dataset: source.name, sha256: actual }
    : { ok: false, dataset: source.name, expected, actual };
}

async function r2Bytes(
  source: Extract<DatasetSource, { kind: "r2" }>,
): Promise<Uint8Array> {
  const object = await source.bucket.get(source.key);
  if (!object) throw new Error(`R2 object not found: ${source.key}`);
  return new Uint8Array(await object.arrayBuffer());
}

// WebCrypto subtle behind a structural type: Node 26 and Workers both expose globalThis.crypto.subtle.
type Subtle = { digest(algorithm: "SHA-256", data: Uint8Array): Promise<ArrayBuffer> };

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  // Named cast: globalThis.crypto is undeclared without DOM lib; both runtimes guarantee the subtle surface.
  const webCrypto = globalThis as unknown as { crypto: { subtle: Subtle } };
  const digest = await webCrypto.crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

// Named-case report: every case with its evidence, in canonical order; FAIL lines carry the detail.
export function formatReport(report: ConformanceReport): string {
  const failed = report.results.filter((result) => !result.pass);
  const lines = [
    `conformance matrix ${report.matrixVersion}: ${report.results.length - failed.length}/${report.results.length} cases passed`,
  ];
  for (const result of report.results) {
    lines.push(
      `${result.pass ? "PASS" : "FAIL"} ${result.case}${result.detail ? ` — ${result.detail}` : ""}`,
    );
  }
  return lines.join("\n");
}
