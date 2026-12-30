// Purpose: Suite for defineMcp/createStatelessServer (features/mcp-handler).
// Responsibilities: registry fidelity, statelessness, envelope outputSchema derivation, ordered interceptor (parse/invoke/validate/escapee), escape hatch, stateless fetch surface, LOC guardrail.
// Rationale: drives the SDK-bound wrapper over InMemoryTransport client<->server pairs and one stateless fetch POST — no network.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { z, ZodError } from "zod";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { McpError } from "@modelcontextprotocol/sdk/types.js";
import {
  envelopeSuccessSchema,
  outputSchemaFor,
  type Provenance,
} from "../src/core/envelope";
import {
  createStatelessServer,
  defineMcp,
  wireOutputSchema,
  type McpServerOptions,
  type McpToolDef,
  type StatelessServer,
} from "../src/features/mcp-handler";

const prov: Provenance = {
  source: "https://example.test/dataset",
  edition_date: "2026-12-01",
  retrieved_at: "2026-12-29T00:00:00Z",
  dataset_version: "v42",
  status: "verified",
};

const okEnvelope = (result: unknown) => ({
  ok: true as const,
  result,
  provenance: prov,
  meta: {},
});

const echoTool: McpToolDef = {
  name: "echo",
  description: "echo the query back inside a success envelope",
  inputSchema: z.object({ query: z.string() }),
  handler: async ({ query }) => okEnvelope({ said: query }),
};

const tamperedTool: McpToolDef = {
  name: "tampered",
  description: "buggy tool emitting a verified-without-source envelope",
  inputSchema: z.object({}),
  handler: async () => ({
    ok: true,
    result: { leak: "v999-tampered-payload" },
    provenance: { ...prov, source: undefined },
    meta: {},
  }),
};

type Session = { client: Client; server: StatelessServer };

async function connect(options: McpServerOptions): Promise<Session> {
  const server = createStatelessServer(options);
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  const client = new Client({ name: "wrapper-test-client", version: "0.0.0" });
  await client.connect(clientTransport);
  return { client, server };
}

async function close(session: Session) {
  await session.client.close();
  await session.server.close();
}

describe("registry + statelessness", () => {
  it("1.1 tools/list yields exactly the registered names, descriptions, input schemas", async () => {
    const options: McpServerOptions = {
      name: "wrapper",
      version: "0.0.0",
      provenance: prov,
      tools: [
        echoTool,
        {
          name: "get_record",
          description: "fetch one record",
          inputSchema: z.object({ id: z.string() }),
          handler: async () => okEnvelope(null),
        },
      ],
    };
    const session = await connect(options);
    try {
      const listing = await session.client.listTools();
      expect(listing.tools.map((tool) => tool.name)).toEqual([
        "echo",
        "get_record",
      ]);
      expect(listing.tools[0]?.description).toBe(echoTool.description);
      const input = listing.tools[0]!.inputSchema;
      expect(input.type).toBe("object");
      expect(input.properties).toMatchObject({ query: { type: "string" } });
      expect(input.required).toEqual(["query"]);
    } finally {
      await close(session);
    }
  });

  it("1.2 two instances serve independent registries with no shared session state", async () => {
    const a = await connect({
      name: "a",
      version: "0.0.0",
      provenance: prov,
      tools: [echoTool],
    });
    const b = await connect({
      name: "b",
      version: "0.0.0",
      provenance: prov,
      tools: [
        {
          name: "beta",
          description: "b-only tool",
          inputSchema: z.object({}),
          handler: async () => okEnvelope(null),
        },
      ],
    });
    try {
      await a.client.callTool({ name: "echo", arguments: { query: "hi" } });
      expect((await b.client.listTools()).tools.map((tool) => tool.name)).toEqual(
        ["beta"],
      );
      await expect(
        a.client.callTool({ name: "beta", arguments: {} }),
      ).rejects.toMatchObject({ code: -32602 });
    } finally {
      await close(a);
      await close(b);
    }
  });
});

describe("conventions: outputSchema + ordered interceptor", () => {
  const successOnly: McpToolDef = {
    name: "success_only",
    description: "cannot fail on domain conditions",
    inputSchema: z.object({}),
    outputSchema: envelopeSuccessSchema,
    handler: async () => okEnvelope(null),
  };
  const domainAble: McpToolDef = {
    name: "domain_able",
    description: "may return domain error envelopes",
    inputSchema: z.object({}),
    handler: async () => okEnvelope(null),
  };

  it("2.1 outputSchema derives from the envelope schemas via one derivation path", async () => {
    const session = await connect({
      name: "wrapper",
      version: "0.0.0",
      provenance: prov,
      tools: [successOnly, domainAble],
    });
    try {
      const listing = await session.client.listTools();
      const so = listing.tools.find((tool) => tool.name === "success_only")!
        .outputSchema!;
      expect(so.title).toBe("success_only");
      expect(so.properties).toMatchObject({
        ok: {},
        result: {},
        provenance: {},
        meta: {},
      });
      const da = listing.tools.find((tool) => tool.name === "domain_able")!
        .outputSchema!;
      expect(da.type).toBe("object");
      const oneOf = da.oneOf as Array<{ properties: Record<string, unknown> }>;
      expect(oneOf).toHaveLength(2);
      expect(Object.keys(oneOf[0]!.properties)).toEqual(
        expect.arrayContaining(["ok", "result", "provenance", "meta"]),
      );
      expect(Object.keys(oneOf[1]!.properties)).toEqual(
        expect.arrayContaining(["ok", "error", "provenance"]),
      );
      // success-only case equals the core derivation, word for word
      expect(wireOutputSchema("x", envelopeSuccessSchema)).toEqual(
        outputSchemaFor("x"),
      );
    } finally {
      await close(session);
    }
  });

  it("2.2 schema-violating return yields ENVELOPE_INVALID protocol fallback; raw payload withheld", async () => {
    const session = await connect({
      name: "wrapper",
      version: "0.0.0",
      provenance: prov,
      tools: [tamperedTool],
    });
    try {
      const failure = (await session.client
        .callTool({ name: "tampered", arguments: {} })
        .catch((e) => e)) as McpError;
      expect(failure.code).toBe(-32603);
      expect(failure.data).toMatchObject({ code: "ENVELOPE_INVALID" });
      const printed = `${failure.message} ${JSON.stringify(failure.data ?? null)}`;
      expect(printed).not.toContain("v999-tampered-payload");
    } finally {
      await close(session);
    }
  });

  it("2.3a fetch-type escapee maps to SOURCE_UNAVAILABLE inside the envelope", async () => {
    const flaky: McpToolDef = {
      name: "flaky",
      description: "throws a fetch failure",
      inputSchema: z.object({}),
      handler: async () => {
        throw new TypeError("fetch failed");
      },
    };
    const session = await connect({
      name: "wrapper",
      version: "0.0.0",
      provenance: prov,
      tools: [flaky],
    });
    try {
      const res = await session.client.callTool({ name: "flaky", arguments: {} });
      expect(res.isError).toBeFalsy();
      const sc = res.structuredContent as Record<string, unknown>;
      expect(sc.ok).toBe(false);
      expect(sc.error).toEqual({
        code: "SOURCE_UNAVAILABLE",
        message: "fetch failed",
        retryable: true,
      });
      expect(sc.provenance).toEqual(prov);
    } finally {
      await close(session);
    }
  });

  it("2.3b ZodError escapee maps to INVALID_INPUT; violating return still takes the fallback (ordering)", async () => {
    const bomber: McpToolDef = {
      name: "bomber",
      description: "throws a ZodError",
      inputSchema: z.object({}),
      handler: async () => {
        throw new ZodError([]);
      },
    };
    const session = await connect({
      name: "wrapper",
      version: "0.0.0",
      provenance: prov,
      tools: [bomber, tamperedTool],
    });
    try {
      const bombed = await session.client.callTool({
        name: "bomber",
        arguments: {},
      });
      expect(bombed.isError).toBeFalsy();
      const sc = bombed.structuredContent as Record<string, unknown>;
      expect(sc.error).toMatchObject({ code: "INVALID_INPUT", retryable: false });
      const violation = (await session.client
        .callTool({ name: "tampered", arguments: {} })
        .catch((e) => e)) as McpError;
      expect(violation.code).toBe(-32603); // fallback, not errorOf mapping of a ZodError
      expect(violation.data).toMatchObject({ code: "ENVELOPE_INVALID" });
    } finally {
      await close(session);
    }
  });

  it("arguments failing inputSchema yield an INVALID_INPUT domain envelope", async () => {
    const session = await connect({
      name: "wrapper",
      version: "0.0.0",
      provenance: prov,
      tools: [echoTool],
    });
    try {
      const res = await session.client.callTool({
        name: "echo",
        arguments: { query: 123 },
      });
      expect(res.isError).toBeFalsy();
      const sc = res.structuredContent as Record<string, unknown>;
      expect(sc.ok).toBe(false);
      expect(sc.error).toMatchObject({ code: "INVALID_INPUT", retryable: false });
      expect(sc.provenance).toEqual(prov);
    } finally {
      await close(session);
    }
  });
});

describe("escape hatch + guardrails", () => {
  it("3.1 createStatelessServer attaches to a manually built transport pair", async () => {
    const server = createStatelessServer({
      name: "direct",
      version: "0.0.0",
      provenance: prov,
      tools: [echoTool],
    });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    const client = new Client({ name: "direct-client", version: "0.0.0" });
    await client.connect(clientTransport);
    try {
      const listing = await client.listTools();
      expect(listing.tools.map((tool) => tool.name)).toEqual(["echo"]);
    } finally {
      await client.close();
      await server.close();
    }
  });

  it("defineMcp serves stateless fetch requests end to end", async () => {
    const handler = defineMcp({
      name: "wrapper",
      version: "0.0.0",
      provenance: prov,
      tools: [echoTool],
    });
    const post = (body: unknown) =>
      handler(
        new Request("http://localhost/mcp", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            accept: "application/json, text/event-stream",
          },
          body: JSON.stringify(body),
        }),
      );
    const listing = await post({ jsonrpc: "2.0", id: 1, method: "tools/list" });
    expect(listing.status).toBe(200);
    const listingBody = (await listing.json()) as {
      result: { tools: Array<{ name: string }> };
    };
    expect(listingBody.result.tools.map((tool) => tool.name)).toEqual(["echo"]);
    const call = await post({
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: { name: "echo", arguments: { query: "hi" } },
    });
    expect(call.status).toBe(200);
    const callBody = (await call.json()) as {
      result: { structuredContent: Record<string, unknown> };
    };
    expect(callBody.result.structuredContent.ok).toBe(true);
  });

  it("3.2 wrapper source stays under 200 LOC excluding blanks and comment-only lines", () => {
    const source = readFileSync(
      new URL("../src/features/mcp-handler/index.ts", import.meta.url),
      "utf8",
    );
    const loc = source
      .split("\n")
      .filter((line) => {
        const trimmed = line.trim();
        return trimmed !== "" && !trimmed.startsWith("//");
      }).length;
    expect(loc).toBeLessThan(200);
  });
});
