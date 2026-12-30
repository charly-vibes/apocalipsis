import { describe, expect, it } from "vitest";
import { z } from "zod";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import {
  envelopeErrorSchema,
  envelopeSuccessSchema,
  withItemEcho,
  type Provenance,
} from "../src/core/envelope";
import { domainError } from "../src/core/errors";

// Live rung 1: the envelope spine over the real MCP protocol (SDK
// client<->server, in-memory transport, JSON-RPC messages). SDK 1.32
// validates structuredContent against the registered outputSchema server-side,
// so the protocol fallback (ENVELOPE_INVALID-shaped -32602) is exercised for
// real. NOTE: outputSchema must be a zod schema; z unions crash SDK 1.32's
// zod-to-json-schema@3 derivation (v3 lib vs v4 internals) — one variant per
// registration is the working shape today (finding filed for the wrapper
// change, apocalipsis-qyq).

const prov: Provenance = {
  source: "https://example.test/dataset",
  edition_date: "2026-12-01",
  retrieved_at: "2026-12-29T00:00:00Z",
  dataset_version: "v42",
  status: "verified",
};

async function connect() {
  const server = new McpServer({ name: "apocalipsis-live", version: "0.0.0" });
  server.registerTool(
    "search_records",
    {
      description: "success variant: envelope over real MCP protocol",
      inputSchema: z.object({ query: z.string() }),
      outputSchema: envelopeSuccessSchema,
    },
    async ({ query }) => {
      const items = withItemEcho([{ id: 1, name: query }], prov);
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({
              ok: true as const,
              result: { items },
              provenance: prov,
              meta: {},
            }),
          },
        ],
        structuredContent: {
          ok: true as const,
          result: { items },
          provenance: prov,
          meta: {},
        },
      };
    },
  );
  server.registerTool(
    "get_record",
    {
      description: "domain-failure variant: NOT_FOUND inside the envelope",
      inputSchema: z.object({ id: z.string() }),
      outputSchema: envelopeErrorSchema,
    },
    async ({ id }) => {
      const envelope = domainError("NOT_FOUND", `no record ${id}`, prov);
      return {
        content: [{ type: "text" as const, text: JSON.stringify(envelope) }],
        structuredContent: envelope,
      };
    },
  );
  server.registerTool(
    "tampered",
    {
      description: "buggy tool emitting a verified-without-source envelope",
      inputSchema: z.object({}),
      outputSchema: envelopeSuccessSchema,
    },
    async () => {
      const bad = {
        ok: true as const,
        result: null,
        provenance: { ...prov, source: undefined, dataset_version: "v42" },
        meta: {},
      };
      return {
        content: [{ type: "text" as const, text: JSON.stringify(bad) }],
        structuredContent: bad,
      };
    },
  );
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  const client = new Client({ name: "live-client", version: "0.0.0" });
  await client.connect(clientTransport);
  return { client, server };
}

describe("live: MCP roundtrip", () => {
  it("success envelope crosses the wire with structured output and item echo", async () => {
    const { client, server } = await connect();
    try {
      const res = await client.callTool({
        name: "search_records",
        arguments: { query: "alpha" },
      });
      expect(res.isError).toBeFalsy();
      const sc = res.structuredContent as Record<string, unknown>;
      expect(sc.ok).toBe(true);
      expect(sc.provenance).toEqual(prov);
      const result = sc.result as { items: Array<Record<string, unknown>> };
      expect(result.items[0]).toMatchObject({ id: 1, dataset_version: "v42" });
    } finally {
      await client.close();
      await server.close();
    }
  });

  it("domain failure returns NOT_FOUND inside the envelope, no protocol fault", async () => {
    const { client, server } = await connect();
    try {
      const res = await client.callTool({
        name: "get_record",
        arguments: { id: "absent-1" },
      });
      expect(res.isError).toBeFalsy(); // domain condition, NOT a JSON-RPC error
      const sc = res.structuredContent as {
        ok: boolean;
        error: { code: string; retryable: boolean };
        provenance: Provenance;
      };
      expect(sc.ok).toBe(false);
      expect(sc.error).toEqual({
        code: "NOT_FOUND",
        message: "no record absent-1",
        retryable: false,
      });
      expect(sc.provenance.dataset_version).toBe("v42"); // caller error still names the edition
    } finally {
      await client.close();
      await server.close();
    }
  });

  it("tampered envelope is rejected at the protocol level, structuredContent withheld", async () => {
    const { client, server } = await connect();
    try {
      const res = await client.callTool({
        name: "tampered",
        arguments: {},
      });
      expect(res.isError).toBe(true);
      const text = (res.content as Array<{ text?: string }>)[0]?.text ?? "";
      expect(text).toContain("-32602");
      expect(text).toContain("prov_complete"); // the refine's own message surfaces
      expect(res.structuredContent).toBeUndefined(); // never reaches the wire
    } finally {
      await client.close();
      await server.close();
    }
  });

  it("tools/list exposes the registered tools with input schemas", async () => {
    const { client, server } = await connect();
    try {
      const { tools } = await client.listTools();
      expect(tools.map((t) => t.name).sort()).toEqual([
        "get_record",
        "search_records",
        "tampered",
      ]);
      for (const tool of tools) {
        expect(tool.inputSchema).toHaveProperty("properties");
      }
    } finally {
      await client.close();
      await server.close();
    }
  });
});
