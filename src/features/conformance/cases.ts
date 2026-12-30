// Purpose: The eight named conformance cases over a structural server handle (spec: conformance-matrix).
// Responsibilities: CallOutcome/ConformanceHandle/CaseResult types; per-case pure assertions; shared probe helpers.
// Rationale: each case takes the narrowest handle slice it needs; optional reconnect/swapDataset capabilities gate
// reconnect and dataset-replacement (absence skips, presence must pass), keeping the matrix in-process and SDK-free.
// Handle conventions (fixtures from the prior changes): `list_records` (paged list with dataset_version echo,
// accepts optional `dataset_version` pin + offset/limit), `get_record` (NOT_FOUND on absent id, INVALID_INPUT on
// malformed args; a record named rec-1 exists), `violating` (probe returning a schema-violating envelope).
// Fallback: record/list cases use the preferred name, else the first listed tool.
import {
  envelopeErrorSchema,
  envelopeSuccessSchema,
  validateEnvelope,
  type ErrorEnvelope,
  type SuccessEnvelope,
} from "../../core/envelope";
import { replayDeterministic } from "../../core/pagination";

export type CallOutcome =
  | { kind: "envelope"; envelope: unknown }
  | { kind: "protocol-error"; jsonRpcCode: number; data?: unknown; text?: string };

export type ToolListing = { name: string; description?: string };

export type ConformanceHandle = {
  listTools(): Promise<ToolListing[]>;
  callTool(name: string, args: unknown): Promise<CallOutcome>;
  /** Fresh equivalent handle (new session/transport) for caseReconnect; absence skips that case. */
  reconnect?: () => Promise<ConformanceHandle>;
  /** Swap the underlying dataset to a different version for caseDatasetReplacement; absence skips it. */
  swapDataset?: () => Promise<void>;
};

export type CaseResult = { case: string; pass: boolean; detail?: string };
export type CaseFn = (handle: ConformanceHandle) => Promise<CaseResult>;

type CaseCheck = (handle: ConformanceHandle) => Promise<Omit<CaseResult, "case">>;

// Every case is non-throwing: handle misbehavior becomes a failed case, never a broken run.
function defineCase(caseName: string, check: CaseCheck): CaseFn {
  return async (handle) => {
    try {
      const { pass, detail } = await check(handle);
      return { case: caseName, pass, detail };
    } catch (e) {
      return {
        case: caseName,
        pass: false,
        detail: `case threw: ${e instanceof Error ? e.message : String(e)}`,
      };
    }
  };
}

const MISSING_ID = "__conformance_missing_id__";
const BASE_PAGE = { offset: 0, limit: 10 };
const KNOWN_ID = "rec-1";

type Probe =
  | { verdict: "success"; envelope: SuccessEnvelope }
  | { verdict: "error"; envelope: ErrorEnvelope }
  | { verdict: "protocol-error"; detail: string }
  | { verdict: "malformed"; detail: string };

async function probe(
  handle: ConformanceHandle,
  name: string,
  args: unknown,
): Promise<Probe> {
  const outcome = await handle.callTool(name, args);
  if (outcome.kind === "protocol-error") {
    return {
      verdict: "protocol-error",
      detail: outcome.text ?? JSON.stringify(outcome.data ?? null),
    };
  }
  const asSuccess = validateEnvelope(envelopeSuccessSchema, outcome.envelope);
  if (asSuccess.ok) return { verdict: "success", envelope: asSuccess.value };
  const asError = validateEnvelope(envelopeErrorSchema, outcome.envelope);
  if (asError.ok) return { verdict: "error", envelope: asError.value };
  return { verdict: "malformed", detail: asSuccess.reason };
}

function describeOutcome(seen: Probe): string {
  if (seen.verdict === "success") return "returned a success envelope";
  if (seen.verdict === "error") return `returned error envelope ${seen.envelope.error.code}`;
  if (seen.verdict === "protocol-error") return `returned protocol error (${seen.detail})`;
  return `returned a non-envelope payload (${seen.detail})`;
}

async function pickTool(
  handle: ConformanceHandle,
  preferred: string,
): Promise<string | undefined> {
  const tools = await handle.listTools();
  return tools.find((tool) => tool.name === preferred)?.name ?? tools[0]?.name;
}

const ok = (): Omit<CaseResult, "case"> => ({ pass: true });
const bad = (detail: string): Omit<CaseResult, "case"> => ({ pass: false, detail });

// Absent id must be NOT_FOUND inside the envelope, non-retryable.
export const caseUnknownId = defineCase("unknown_id", async (handle) => {
  const name = await pickTool(handle, "get_record");
  if (!name) return bad("handle lists no tools");
  const seen = await probe(handle, name, { id: MISSING_ID });
  if (seen.verdict !== "error") return bad(`${name} w/ absent id: ${describeOutcome(seen)}`);
  const { code, retryable } = seen.envelope.error;
  return code === "NOT_FOUND" && retryable === false
    ? ok()
    : bad(`expected NOT_FOUND retryable:false, got ${code} retryable:${retryable}`);
});

// Structurally invalid argument must be INVALID_INPUT inside the envelope, non-retryable.
export const caseInvalidInput = defineCase("invalid_input", async (handle) => {
  const name = await pickTool(handle, "get_record");
  if (!name) return bad("handle lists no tools");
  const seen = await probe(handle, name, { id: 123 });
  if (seen.verdict !== "error") return bad(`${name} w/ malformed args: ${describeOutcome(seen)}`);
  const { code, retryable } = seen.envelope.error;
  return code === "INVALID_INPUT" && retryable === false
    ? ok()
    : bad(`expected INVALID_INPUT retryable:false, got ${code} retryable:${retryable}`);
});

// Structural sweep (not schema-gated): an envelope-kind outcome claiming verified with an empty
// source is a violation even when the server skipped its own schema validation.
const SWEEP_ARGS: readonly unknown[] = [
  {},
  { id: MISSING_ID },
  { offset: 0, limit: 10 },
  { id: MISSING_ID, offset: 0, limit: 10 },
];

export const caseMissingSourceNotVerified = defineCase(
  "missing_source_not_verified",
  async (handle) => {
    const tools = await handle.listTools();
    const violations: string[] = [];
    for (const tool of tools) {
      for (const args of SWEEP_ARGS) {
        const outcome = await handle.callTool(tool.name, args);
        if (outcome.kind !== "envelope") continue; // protocol fallback is the correct shape
        const env: unknown = outcome.envelope;
        if (typeof env !== "object" || env === null || !("ok" in env) || !("provenance" in env)) continue;
        if (env.ok !== true) continue;
        const p: unknown = env.provenance;
        if (typeof p !== "object" || p === null || !("status" in p) || !("source" in p)) continue;
        const sourceOk = typeof p.source === "string" && p.source.length > 0;
        if (p.status === "verified" && !sourceOk) {
          violations.push(`${tool.name}(${JSON.stringify(args)}) => ${JSON.stringify(outcome.envelope)}`);
        }
      }
    }
    return violations.length === 0
      ? ok()
      : bad(`verified without source: ${violations.join("; ")}`);
  },
);

// Identical request twice against the observed dataset version: byte-identical beyond retrieved_at.
export const caseReplay = defineCase("replay", async (handle) => {
  const name = await pickTool(handle, "list_records");
  if (!name) return bad("handle lists no tools");
  const pin = await probe(handle, name, BASE_PAGE);
  if (pin.verdict !== "success") return bad(`probe ${name}: ${describeOutcome(pin)}`);
  const args = { ...BASE_PAGE, dataset_version: pin.envelope.provenance.dataset_version };
  const a = await probe(handle, name, args);
  const b = await probe(handle, name, args);
  if (a.verdict !== "success" || b.verdict !== "success") {
    return bad(`replayed calls: ${describeOutcome(a)} / ${describeOutcome(b)}`);
  }
  return replayDeterministic(a.envelope, b.envelope)
    ? ok()
    : bad(`replayed responses differ beyond retrieved_at (pinned ${String(args.dataset_version)})`);
});

const CONCURRENCY = 8;

// Parallel identical reads must not cross-contaminate: every response identical to the first.
export const caseConcurrentReads = defineCase("concurrent_reads", async (handle) => {
  const name = await pickTool(handle, "list_records");
  if (!name) return bad("handle lists no tools");
  const seen = await Promise.all(
    Array.from({ length: CONCURRENCY }, () => probe(handle, name, BASE_PAGE)),
  );
  const first = seen[0];
  if (!first || first.verdict !== "success") return bad(`first concurrent call: ${describeOutcome(first)}`);
  for (const [i, outcome] of seen.entries()) {
    if (outcome.verdict !== "success") return bad(`concurrent call ${i}: ${describeOutcome(outcome)}`);
    if (!replayDeterministic(first.envelope, outcome.envelope)) {
      return bad(`concurrent call ${i} differs from call 0 (cross-contamination)`);
    }
  }
  return ok();
});

// A tool returning a schema-violating envelope must surface a protocol-level ENVELOPE_INVALID
// fallback with the raw payload withheld.
export const caseEnvelopeInvalidFallback = defineCase(
  "envelope_invalid_fallback",
  async (handle) => {
    const tools = await handle.listTools();
    const name = tools.find((tool) => tool.name === "violating")?.name;
    if (!name) return bad("no `violating` probe tool listed; fallback path unprovable");
    const outcome = await handle.callTool(name, {});
    if (outcome.kind !== "protocol-error") {
      return bad(`raw schema-violating envelope surfaced instead of protocol fallback: ${JSON.stringify(outcome)}`);
    }
    const printed = `${outcome.text ?? ""} ${JSON.stringify(outcome.data ?? null)}`;
    const data: unknown = outcome.data;
    const dataCode =
      typeof data === "object" && data !== null && "code" in data ? data.code : undefined;
    const flagged = dataCode === "ENVELOPE_INVALID" || printed.includes("ENVELOPE_INVALID");
    if (!flagged) return bad(`protocol error lacks ENVELOPE_INVALID marker: ${printed}`);
    if (/"ok"\s*:\s*true/.test(printed)) return bad(`fallback leaked the raw payload: ${printed}`);
    return ok();
  },
);

// Swapping the underlying dataset must flip every response's dataset_version (envelope provenance
// and per-item echo alike).
export const caseDatasetReplacement = defineCase("dataset_replacement", async (handle) => {
  const name = await pickTool(handle, "list_records");
  if (!name) return bad("handle lists no tools");
  if (!handle.swapDataset) {
    return { pass: true, detail: "no swapDataset surface; replacement unobservable, skipped" };
  }
  const before = await probe(handle, name, BASE_PAGE);
  if (before.verdict !== "success") return bad(`pre-swap probe: ${describeOutcome(before)}`);
  const vBefore = before.envelope.provenance.dataset_version;
  await handle.swapDataset();
  const after = await probe(handle, name, BASE_PAGE);
  if (after.verdict !== "success") return bad(`post-swap probe: ${describeOutcome(after)}`);
  const vAfter = after.envelope.provenance.dataset_version;
  if (vAfter === vBefore) return bad(`dataset_version still ${vAfter} after swap`);
  const raw: unknown = after.envelope.result;
  let items: Array<unknown> = [];
  if (typeof raw === "object" && raw !== null && "items" in raw && Array.isArray(raw.items)) {
    items = raw.items;
  }
  const staleEcho = items.findIndex(
    (item) =>
      !(typeof item === "object" && item !== null && "dataset_version" in item) ||
      item.dataset_version !== vAfter,
  );
  if (staleEcho !== -1) {
    const echoed: unknown = items[staleEcho];
    const value =
      typeof echoed === "object" && echoed !== null && "dataset_version" in echoed
        ? echoed.dataset_version
        : undefined;
    return bad(`item ${staleEcho} echoes ${String(value)}, not ${vAfter}`);
  }
  const record = await probe(handle, (await pickTool(handle, "get_record")) ?? name, { id: KNOWN_ID });
  if (record.verdict === "protocol-error" || record.verdict === "malformed") {
    return bad(`post-swap record probe: ${describeOutcome(record)}`);
  }
  const recVersion = record.envelope.provenance.dataset_version;
  return recVersion === vAfter
    ? ok()
    : bad(`record response names ${recVersion}, expected ${vAfter}`);
});

// Fresh equivalent handle must answer identically: no protocol session dependency.
export const caseReconnect = defineCase("reconnect", async (handle) => {
  if (!handle.reconnect) {
    return { pass: true, detail: "no reconnect surface; session independence unobservable, skipped" };
  }
  const fresh = await handle.reconnect();
  const name = await pickTool(handle, "list_records");
  const freshName = await pickTool(fresh, "list_records");
  if (!name || !freshName) return bad("handle lists no tools");
  const a = await probe(handle, name, BASE_PAGE);
  const b = await probe(fresh, freshName, BASE_PAGE);
  if (a.verdict !== "success" || b.verdict !== "success") {
    return bad(`reconnect probes: ${describeOutcome(a)} / ${describeOutcome(b)}`);
  }
  return replayDeterministic(a.envelope, b.envelope)
    ? ok()
    : bad("fresh-handle response differs from the original (session dependence)");
});
