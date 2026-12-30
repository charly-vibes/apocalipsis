// Purpose: live demo — the envelope spine served over MCP Streamable HTTP from
// a Cloudflare Workers runtime (wrangler dev / deploy). Harness only: NOT
// library surface; the wrapper change (apocalipsis-qyq) formalizes this wiring.
// Responsibilities: register envelope tools with SDK schema validation; serve
// /mcp statelessly; every request gets a fresh server+transport pair.
// Rationale: proves the tracer against the actual deployment surface
// (workerd), not just in-process transports.
import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import {
  envelopeErrorSchema,
  envelopeInvalidFallback,
  envelopeSuccessSchema,
  validateEnvelope,
  withItemEcho,
  type Provenance,
} from "../src/core/envelope";
import { domainError } from "../src/core/errors";

const prov: Provenance = {
  source: "https://example.test/dataset",
  edition_date: "2026-12-01",
  retrieved_at: "2026-12-29T00:00:00Z",
  dataset_version: "v42",
  status: "verified",
};

function makeServer(): McpServer {
  const server = new McpServer({ name: "apocalipsis-live", version: "0.0.0" });
  server.registerTool(
    "search_records",
    {
      description: "success envelope over MCP Streamable HTTP",
      inputSchema: z.object({ query: z.string() }),
      outputSchema: envelopeSuccessSchema,
    },
    async ({ query }) => {
      const items = withItemEcho([{ id: 1, name: query }], prov);
      const envelope = {
        ok: true as const,
        result: { items },
        provenance: prov,
        meta: {},
      };
      const v = validateEnvelope(envelopeSuccessSchema, envelope);
      if (!v.ok) {
        // never return a schema-violating envelope — protocol fallback
        const fb = envelopeInvalidFallback(v.reason);
        throw new Error(JSON.stringify(fb));
      }
      return {
        content: [{ type: "text", text: JSON.stringify(envelope) }],
        structuredContent: envelope,
      };
    },
  );
  server.registerTool(
    "get_record",
    {
      description: "domain failure: NOT_FOUND inside the envelope",
      inputSchema: z.object({ id: z.string() }),
      outputSchema: envelopeErrorSchema,
    },
    async ({ id }) => {
      const envelope = domainError("NOT_FOUND", `no record ${id}`, prov);
      return {
        content: [{ type: "text", text: JSON.stringify(envelope) }],
        structuredContent: envelope,
      };
    },
  );
  server.registerTool(
    "tampered",
    {
      description: "emits a schema-violating envelope (verified without source)",
      inputSchema: z.object({}),
      outputSchema: envelopeSuccessSchema,
    },
    async () => {
      const bad = {
        ok: true as const,
        result: null,
        provenance: { ...prov, source: undefined },
        meta: {},
      };
      return {
        content: [{ type: "text", text: JSON.stringify(bad) }],
        structuredContent: bad,
      };
    },
  );
  return server;
}

export default {
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname !== "/mcp") {
      return new Response("use POST /mcp", { status: 404 });
    }
    // stateless: fresh pair per request, no session id, plain JSON responses
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
      enableDnsRebindingProtection: false,
    });
    const server = makeServer();
    await server.connect(transport);
    try {
      return await transport.handleRequest(req);
    } finally {
      await server.close();
    }
  },
};
