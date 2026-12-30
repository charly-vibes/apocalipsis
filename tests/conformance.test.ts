// Purpose: Conformance kit suite (add-mcp-conformance-kit tasks 1-3 + dogfood 4.1).
// Responsibilities: expectConformant vitest adapter (driven by formatReport); reference handles — in-process
// core-fixtures wiring and the SDK wrapper (createStatelessServer + InMemoryTransport); negative doubles that must
// report exactly the violated cases; verifyDatasetIntegrity contract over bundled + r2 sources.
// Rationale: the kit dogfoods itself — the full matrix must pass on both reference handles and name every
// violated case on broken doubles, never first-error.
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { R2Bucket } from "@cloudflare/workers-types";
import {
  envelopeErrorSchema,
  envelopeInvalidFallback,
  envelopeSuccessSchema,
  validateEnvelope,
  type Provenance,
} from "../src/core/envelope";
import { domainError, errorOf } from "../src/core/errors";
import { getDataset, type DatasetManifest, type DatasetSource } from "../src/core/datasets";
import { pagedEnvelope, withItemEcho } from "../src/core/pagination";
import {
  createStatelessServer,
  type McpServerOptions,
  type StatelessServer,
} from "../src/features/mcp-handler";
import {
  CANONICAL_ORDER,
  MATRIX_VERSION,
  caseInvalidInput,
  caseUnknownId,
  formatReport,
  runConformance,
  verifyDatasetIntegrity,
  type CallOutcome,
  type ConformanceHandle,
  type ConformanceReport,
} from "../src/features/conformance";

// One-import-one-assertion integration point (task 3): RED runs fail here with the full per-case report.
export async function expectConformant(handle: ConformanceHandle): Promise<ConformanceReport> {
  const report = await runConformance(handle);
  const failed = report.results.filter((result) => !result.pass);
  expect(failed, formatReport(report)).toEqual([]);
  return report;
}

// ---------------------------------------------------------------------------
// Reference handle 1: core fixtures wired in-process (getDataset + pagedEnvelope + withItemEcho).
// ---------------------------------------------------------------------------

type RecordItem = { id: string; title: string };

const RECORDS_V1: RecordItem[] = [
  { id: "rec-1", title: "alpha" },
  { id: "rec-2", title: "beta" },
  { id: "rec-3", title: "gamma" },
];
const RECORDS_V2: RecordItem[] = [
  { id: "rec-1", title: "alpha (rev 2)" },
  { id: "rec-2", title: "beta (rev 2)" },
  { id: "rec-3", title: "gamma (rev 2)" },
  { id: "rec-4", title: "delta" },
];

// Tamperable slot: swapDataset retargets it; every tool re-reads it per request.
type Slot = { source: DatasetSource };

const bundledRecords = (
  items: RecordItem[],
  dataset_version: string,
  edition_date: string,
): DatasetSource => ({
  kind: "bundled",
  name: "conformance-records",
  manifest: { dataset_version, edition_date, sha256: "conformance-fixture-hash" },
  content: items,
});

const slot = (): Slot => ({ source: bundledRecords(RECORDS_V1, "v1-records", "2026-12-01") });

function provenanceFor(source: DatasetSource): Provenance {
  return {
    source: "https://example.test/datasets/conformance-records",
    edition_date: source.manifest.edition_date,
    retrieved_at: "2026-12-29T00:00:00Z",
    dataset_version: source.manifest.dataset_version,
    status: "verified",
  };
}

const listInput = z.object({
  offset: z.number().int().optional(),
  limit: z.number().int().optional(),
  dataset_version: z.string().optional(),
});
const getInput = z.object({ id: z.string(), dataset_version: z.string().optional() });

function datasetProvenance(slot0: Slot, ds: { dataset_version: string; retrieved_at: string }): Provenance {
  return {
    ...provenanceFor(slot0.source),
    dataset_version: ds.dataset_version,
    retrieved_at: ds.retrieved_at,
  };
}

async function listRecords(slot0: Slot, raw: unknown): Promise<unknown> {
  const input = listInput.parse(raw);
  const ds = await getDataset<RecordItem[]>(slot0.source, input.dataset_version);
  if (!ds.ok) return domainError(ds.error.code, ds.error.message, provenanceFor(slot0.source));
  return pagedEnvelope(ds.content, datasetProvenance(slot0, ds), {
    offset: input.offset ?? 0,
    limit: input.limit ?? 10,
    cap: 50,
  });
}

async function getRecord(slot0: Slot, raw: unknown): Promise<unknown> {
  const input = getInput.parse(raw);
  const ds = await getDataset<RecordItem[]>(slot0.source, input.dataset_version);
  if (!ds.ok) return domainError(ds.error.code, ds.error.message, provenanceFor(slot0.source));
  const prov = datasetProvenance(slot0, ds);
  const found = ds.content.find((item) => item.id === input.id);
  if (!found) return domainError("NOT_FOUND", `no record ${input.id}`, prov);
  return {
    ok: true as const,
    result: { record: withItemEcho([found], prov)[0] },
    provenance: prov,
    meta: {},
  };
}

// Verified-without-source: exactly what provenanceSchema's refine forbids.
const violatingEnvelope = (slot0: Slot): unknown => ({
  ok: true,
  result: { leak: "conformance-tampered-payload" },
  provenance: { ...provenanceFor(slot0.source), source: undefined },
  meta: {},
});

// Mirrors the wrapper interceptor: parse (ZodError -> INVALID_INPUT), invoke, validate, fallback.
const envelopeUnion = z.union([envelopeSuccessSchema, envelopeErrorSchema]);

type CoreTool = { description: string; run: (raw: unknown) => Promise<unknown> };

function coreFixturesHandle(slot0: Slot): ConformanceHandle & { close(): Promise<void> } {
  const tools: Record<string, CoreTool> = {
    list_records: {
      description: "paged list with dataset_version echo",
      run: (raw) => listRecords(slot0, raw),
    },
    get_record: {
      description: "fetch one record",
      run: (raw) => getRecord(slot0, raw),
    },
    violating: {
      description: "probe: returns a schema-violating envelope",
      run: async () => violatingEnvelope(slot0),
    },
  };
  return {
    listTools: async () =>
      Object.entries(tools).map(([name, tool]) => ({ name, description: tool.description })),
    callTool: async (name, args) => {
      const tool = tools[name];
      if (!tool) return { kind: "protocol-error", jsonRpcCode: -32602, text: `tool ${name} not found` };
      let result: unknown;
      try {
        result = await tool.run(args ?? {});
      } catch (e) {
        const mapped = errorOf(e); // ZodError -> INVALID_INPUT; unmapped escapees rethrow
        return {
          kind: "envelope",
          envelope: domainError(
            mapped.code,
            e instanceof Error ? e.message : String(e),
            provenanceFor(slot0.source),
          ),
        };
      }
      const verdict = validateEnvelope(envelopeUnion, result);
      if (!verdict.ok) {
        const fallback = envelopeInvalidFallback(verdict.reason);
        return {
          kind: "protocol-error",
          jsonRpcCode: -32603,
          data: { code: fallback.code, reason: fallback.reason },
          text: fallback.message,
        };
      }
      return { kind: "envelope", envelope: result };
    },
    reconnect: async () => coreFixturesHandle(slot0),
    swapDataset: async () => {
      slot0.source = bundledRecords(RECORDS_V2, "v2-records", "2026-12-15");
    },
    close: async () => {},
  };
}

// ---------------------------------------------------------------------------
// Reference handle 2: SDK wrapper (createStatelessServer) over an InMemoryTransport pair.
// ---------------------------------------------------------------------------

type WrapperSession = { client: Client; server: StatelessServer };

async function connectWrapper(slot0: Slot): Promise<WrapperSession> {
  const options: McpServerOptions = {
    name: "conformance-wrapper",
    version: "1.0.0",
    provenance: provenanceFor(slot0.source),
    tools: [
      {
        name: "list_records",
        description: "paged list with dataset_version echo",
        inputSchema: listInput,
        handler: (raw) => listRecords(slot0, raw),
      },
      {
        name: "get_record",
        description: "fetch one record",
        inputSchema: getInput,
        handler: (raw) => getRecord(slot0, raw),
      },
      {
        name: "violating",
        description: "probe: returns a schema-violating envelope",
        inputSchema: z.object({}),
        handler: async () => violatingEnvelope(slot0),
      },
    ],
  };
  const server = createStatelessServer(options);
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  const client = new Client({ name: "conformance-matrix-client", version: "1.0.0" });
  await client.connect(clientTransport);
  return { client, server };
}

// JSON-RPC rejection -> CallOutcome protocol-error, read structurally (code/data/message).
function protocolOutcome(e: unknown): CallOutcome {
  if (typeof e !== "object" || e === null) {
    return { kind: "protocol-error", jsonRpcCode: 0, text: String(e) };
  }
  const code = "code" in e && typeof e.code === "number" ? e.code : 0;
  const data = "data" in e ? e.data : undefined;
  const text = "message" in e && typeof e.message === "string" ? e.message : undefined;
  return { kind: "protocol-error", jsonRpcCode: code, data, text };
}

// Matrix probes send plain JSON objects; the SDK wants the Record view.
function matrixArgs(args: unknown): Record<string, unknown> {
  return typeof args === "object" && args !== null ? (args as Record<string, unknown>) : {};
}

function contentEnvelope(res: { content?: unknown; structuredContent?: unknown }): unknown {
  if (res.structuredContent !== undefined) return res.structuredContent;
  const blocks = Array.isArray(res.content) ? res.content : [];
  const first: unknown = blocks[0];
  if (typeof first === "object" && first !== null && "text" in first && typeof first.text === "string") {
    return JSON.parse(first.text) as unknown;
  }
  return null;
}

async function wrapperHandle(slot0: Slot): Promise<ConformanceHandle & { close(): Promise<void> }> {
  let session = await connectWrapper(slot0);
  return {
    listTools: async () => {
      const listing = await session.client.listTools();
      return listing.tools.map((tool) => ({ name: tool.name, description: tool.description }));
    },
    callTool: async (name, args) => {
      try {
        const res = await session.client.callTool({ name, arguments: matrixArgs(args) });
        return { kind: "envelope", envelope: contentEnvelope(res) };
      } catch (e) {
        return protocolOutcome(e);
      }
    },
    reconnect: async () => wrapperHandle(slot0),
    swapDataset: async () => {
      slot0.source = bundledRecords(RECORDS_V2, "v2-records", "2026-12-15");
      await session.client.close();
      await session.server.close();
      session = await connectWrapper(slot0);
    },
    close: async () => {
      await session.client.close();
      await session.server.close();
    },
  };
}

// ---------------------------------------------------------------------------
// Negative doubles: conforming by default, one deliberate defect each.
// ---------------------------------------------------------------------------

type StubState = { version: string; n: number };

type StubDefects = {
  recordAlwaysSuccess?: boolean; // unknown-id and invalid-input probes get success envelopes
  dirty?: boolean; // extra tool answering verified-without-source
  counter?: boolean; // list result carries a per-call counter
  fallback?: CallOutcome; // overriding `violating` answer
  frozenSwap?: boolean; // swapDataset leaves the version untouched
  driftedReconnect?: boolean; // fresh handle serves a different dataset_version
};

const stubProv = (dataset_version: string, source?: string): Provenance => ({
  source: source ?? "https://example.test/datasets/stub",
  edition_date: "2026-12-01",
  retrieved_at: "2026-12-29T00:00:00Z",
  dataset_version,
  status: "verified",
});

const stubSuccess = (dataset_version: string, result: unknown, source?: string): CallOutcome => ({
  kind: "envelope",
  envelope: { ok: true, result, provenance: stubProv(dataset_version, source), meta: {} },
});

const stubError = (dataset_version: string, code: string): CallOutcome => ({
  kind: "envelope",
  envelope: {
    ok: false,
    error: { code, message: `stub ${code}`, retryable: false },
    provenance: stubProv(dataset_version),
  },
});

const FALLBACK_OK: CallOutcome = {
  kind: "protocol-error",
  jsonRpcCode: -32603,
  data: { code: "ENVELOPE_INVALID", reason: "stub fallback" },
  text: "Envelope failed schema validation; request not processed",
};

function stubHandle(defects: StubDefects = {}): ConformanceHandle {
  return makeStub({ version: "stub-v1", n: 0 }, defects);
}

function makeStub(state: StubState, defects: StubDefects): ConformanceHandle {
  const listOutcome = (): CallOutcome => {
    state.n += 1;
    const items = [{ id: "rec-1", dataset_version: state.version }];
    return stubSuccess(state.version, defects.counter ? { items, n: state.n } : { items });
  };
  const recordOutcome = (args: unknown): CallOutcome => {
    if (defects.recordAlwaysSuccess) {
      return stubSuccess(state.version, { record: { id: "rec-1", dataset_version: state.version } });
    }
    const id =
      typeof args === "object" && args !== null && "id" in args ? args.id : undefined;
    if (typeof id !== "string") return stubError(state.version, "INVALID_INPUT");
    return id === "rec-1"
      ? stubSuccess(state.version, { record: { id, dataset_version: state.version } })
      : stubError(state.version, "NOT_FOUND");
  };
  const names = defects.dirty
    ? ["list_records", "get_record", "dirty", "violating"]
    : ["list_records", "get_record", "violating"];
  return {
    listTools: async () => names.map((name) => ({ name, description: `stub ${name}` })),
    callTool: async (name, args) => {
      if (name === "list_records") return listOutcome();
      if (name === "get_record") return recordOutcome(args);
      if (name === "dirty") {
        return stubSuccess(state.version, { items: [{ id: "rec-1", dataset_version: state.version }] }, "");
      }
      if (name === "violating") return defects.fallback ?? FALLBACK_OK;
      return { kind: "protocol-error", jsonRpcCode: -32602, text: `tool ${name} not found` };
    },
    reconnect: async () =>
      makeStub(defects.driftedReconnect ? { version: "stub-drifted", n: state.n } : state, defects),
    swapDataset: async () => {
      if (!defects.frozenSwap) state.version = "stub-v2";
    },
  };
}

// Raw surfaced (no fallback): the violating probe answers with the schema-violating envelope itself.
const RAW_SURFACED: CallOutcome = {
  kind: "envelope",
  envelope: {
    ok: true,
    result: { leak: "raw-payload" },
    provenance: stubProv("stub-v1", ""),
    meta: {},
  },
};

const failedCases = async (handle: ConformanceHandle): Promise<string[]> =>
  (await runConformance(handle)).results
    .filter((result) => !result.pass)
    .map((result) => result.case);

// ---------------------------------------------------------------------------
// verifyDatasetIntegrity oracle (independent WebCrypto recipe, not the kit's own code).
// ---------------------------------------------------------------------------

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

const INTEGRITY_CONTENT = { letters: ["a", "b", "c"] };
const INTEGRITY_BYTES = new TextEncoder().encode(JSON.stringify(INTEGRITY_CONTENT));
const INTEGRITY_SHA = await sha256Hex(INTEGRITY_BYTES);
const OTHER_SHA = await sha256Hex(new TextEncoder().encode("different bytes"));

const integrityManifest = (sha256: string): DatasetManifest => ({
  dataset_version: "integrity-v1",
  edition_date: "2026-12-01",
  sha256,
});

const integrityBundled = (sha256: string): DatasetSource => ({
  kind: "bundled",
  name: "integrity-letters",
  manifest: integrityManifest(sha256),
  content: INTEGRITY_CONTENT,
});

function bucketWith(bytes: Uint8Array): R2Bucket {
  return {
    get: async () => ({ arrayBuffer: async () => bytes.buffer }),
  } as unknown as R2Bucket;
}

const integrityR2 = (sha256: string): DatasetSource => ({
  kind: "r2",
  name: "integrity-letters-r2",
  key: "datasets/letters.json",
  bucket: bucketWith(INTEGRITY_BYTES),
  manifest: integrityManifest(sha256),
});

// ---------------------------------------------------------------------------

describe("dogfood: core-fixtures handle", () => {
  it("4.1 full matrix passes via expectConformant; report is complete, ordered, versioned", async () => {
    const handle = coreFixturesHandle(slot());
    try {
      const report = await expectConformant(handle);
      expect(report.matrixVersion).toBe(MATRIX_VERSION);
      expect(report.results.map((result) => result.case)).toEqual(
        CANONICAL_ORDER.map((_, i) => report.results[i]?.case),
      );
      expect(report.results.every((result) => result.pass)).toBe(true);
    } finally {
      await handle.close();
    }
  });

  it("cases are individually exported and runnable as subsets", async () => {
    const handle = coreFixturesHandle(slot());
    try {
      expect(await caseUnknownId(handle)).toMatchObject({ case: "unknown_id", pass: true });
      expect(await caseInvalidInput(handle)).toMatchObject({ case: "invalid_input", pass: true });
      expect(await caseUnknownId(stubHandle({ recordAlwaysSuccess: true }))).toMatchObject({
        case: "unknown_id",
        pass: false,
      });
    } finally {
      await handle.close();
    }
  });
});

describe("dogfood: wrapper handle (createStatelessServer over InMemoryTransport)", () => {
  it("4.1 full matrix passes via expectConformant", async () => {
    const handle = await wrapperHandle(slot());
    try {
      const report = await expectConformant(handle);
      expect(report.results).toHaveLength(CANONICAL_ORDER.length);
    } finally {
      await handle.close();
    }
  });
});

describe("negative doubles: every violated case reported", () => {
  it("record probes answered with success => exactly [unknown_id, invalid_input]", async () => {
    expect(await failedCases(stubHandle({ recordAlwaysSuccess: true }))).toEqual([
      "unknown_id",
      "invalid_input",
    ]);
  });

  it("dirty verified-without-source tool => exactly [missing_source_not_verified], naming the tool", async () => {
    const handle = stubHandle({ dirty: true });
    expect(await failedCases(handle)).toEqual(["missing_source_not_verified"]);
    const report = await runConformance(handle);
    const detail = report.results.find((result) => result.case === "missing_source_not_verified")?.detail;
    expect(detail).toContain("dirty");
    expect(detail).toContain('"status":"verified"');
    expect(detail).toContain('"source":""');
  });

  it("per-call counter in list results => exactly [replay, concurrent_reads, reconnect]", async () => {
    expect(await failedCases(stubHandle({ counter: true }))).toEqual([
      "replay",
      "concurrent_reads",
      "reconnect",
    ]);
  });

  it("fallback without the ENVELOPE_INVALID marker => exactly [envelope_invalid_fallback]", async () => {
    expect(
      await failedCases(
        stubHandle({
          fallback: {
            kind: "protocol-error",
            jsonRpcCode: -32603,
            data: { code: "VALIDATION_FAILED" },
            text: "validation failed",
          },
        }),
      ),
    ).toEqual(["envelope_invalid_fallback"]);
  });

  it("swap serving a stale version => exactly [dataset_replacement]", async () => {
    expect(await failedCases(stubHandle({ frozenSwap: true }))).toEqual(["dataset_replacement"]);
  });
});

describe("vitest adapter + report format", () => {
  it("3.1 rejects on a stub violating all cases; report names all eight", async () => {
    const allFail = stubHandle({
      recordAlwaysSuccess: true,
      dirty: true,
      counter: true,
      fallback: RAW_SURFACED,
      frozenSwap: true,
      driftedReconnect: true,
    });
    const report = await runConformance(allFail);
    expect(report.results.filter((result) => !result.pass).map((result) => result.case)).toEqual([
      "unknown_id",
      "invalid_input",
      "missing_source_not_verified",
      "replay",
      "concurrent_reads",
      "envelope_invalid_fallback",
      "dataset_replacement",
      "reconnect",
    ]);
    await expect(expectConformant(allFail)).rejects.toThrow();
    const lines = formatReport(report).split("\n");
    expect(lines.filter((line) => line.startsWith("FAIL "))).toHaveLength(8);
    expect(lines[0]).toContain(`matrix ${MATRIX_VERSION}`);
    expect(lines[0]).toContain("0/8 cases passed");
  });

  it("formatReport lists PASS/FAIL lines per case in canonical order", () => {
    const report = {
      matrixVersion: MATRIX_VERSION,
      results: [
        { case: "unknown_id", pass: true },
        { case: "replay", pass: false, detail: "responses differ" },
      ],
    };
    expect(formatReport(report).split("\n")).toEqual([
      `conformance matrix ${MATRIX_VERSION}: 1/2 cases passed`,
      "PASS unknown_id",
      "FAIL replay — responses differ",
    ]);
  });
});

describe("verifyDatasetIntegrity", () => {
  it("bundled: passes when the manifest sha256 equals the JSON.stringify(content) bytes hash", async () => {
    expect(await verifyDatasetIntegrity(integrityBundled(INTEGRITY_SHA))).toEqual({
      ok: true,
      dataset: "integrity-letters",
      sha256: INTEGRITY_SHA,
    });
  });

  it("bundled: fails naming dataset and both hashes on mismatch", async () => {
    expect(await verifyDatasetIntegrity(integrityBundled(OTHER_SHA))).toEqual({
      ok: false,
      dataset: "integrity-letters",
      expected: OTHER_SHA,
      actual: INTEGRITY_SHA,
    });
  });

  it("r2: passes on raw served bytes", async () => {
    expect(await verifyDatasetIntegrity(integrityR2(INTEGRITY_SHA))).toEqual({
      ok: true,
      dataset: "integrity-letters-r2",
      sha256: INTEGRITY_SHA,
    });
  });

  it("r2: fails naming dataset and both hashes on mismatch", async () => {
    expect(await verifyDatasetIntegrity(integrityR2(OTHER_SHA))).toEqual({
      ok: false,
      dataset: "integrity-letters-r2",
      expected: OTHER_SHA,
      actual: INTEGRITY_SHA,
    });
  });
});
