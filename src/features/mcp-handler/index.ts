// Purpose: defineMcp — stateless MCP fetch handler composing the core envelope conventions on the official SDK.
// Responsibilities: tool registry; per-request low-level Server + WebStandard transport; ordered interceptor (parse, invoke, validate, escapee map); envelope outputSchema derivation; escape hatch export.
// Rationale: McpServer.registerTool crashes deriving zod-v4 unions (zod-to-json-schema@3), so the low-level Server keeps envelope-union emission and validation here.
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import {
  CallToolRequestSchema,
  ErrorCode,
  ListToolsRequestSchema,
  McpError,
  type CallToolResult,
} from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import {
  envelopeErrorSchema,
  envelopeInvalidFallback,
  envelopeSuccessSchema,
  validateEnvelope,
  type Provenance,
} from "../../core/envelope";
import { domainError, errorOf } from "../../core/errors";

export type McpToolDef = {
  name: string;
  description: string;
  inputSchema: z.ZodType<Record<string, unknown>>;
  outputSchema?: z.ZodType;
  handler: (input: Record<string, unknown>) => Promise<unknown>;
};

export type McpServerOptions = {
  name: string;
  version: string;
  provenance: Provenance;
  tools: readonly McpToolDef[];
};

export type StatelessServer = Server;

type WireSchema = { type: "object"; [key: string]: unknown };

// Default output schema: any tool may fail on domain conditions.
const envelopeUnion = z.union([envelopeSuccessSchema, envelopeErrorSchema]);

export function wireOutputSchema(
  toolName: string,
  schema: z.ZodType,
): WireSchema {
  const raw: Record<string, unknown> = {
    title: toolName,
    ...z.toJSONSchema(schema),
  };
  const wire: WireSchema = { type: "object", ...raw };
  if (raw.anyOf !== undefined) {
    wire.oneOf = raw.anyOf as WireSchema[]; // ok true/false literals are exclusive
    delete wire.anyOf;
  }
  return wire;
}

export function createStatelessServer({
  name,
  version,
  provenance,
  tools,
}: McpServerOptions): StatelessServer {
  const server = new Server({ name, version }, { capabilities: { tools: {} } });
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: tools.map((tool) => ({
      name: tool.name,
      description: tool.description,
      inputSchema: z.toJSONSchema(tool.inputSchema) as WireSchema,
      outputSchema: wireOutputSchema(
        tool.name,
        tool.outputSchema ?? envelopeUnion,
      ),
    })),
  }));
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const tool = tools.find(
      (candidate) => candidate.name === request.params.name,
    );
    if (!tool) {
      throw new McpError(
        ErrorCode.InvalidParams,
        `Tool ${request.params.name} not found`,
      );
    }
    return serve(tool, request.params.arguments, provenance);
  });
  return server;
}

// Ordered chain: parse input; invoke handler; validate return; catch escapees.
async function serve(
  tool: McpToolDef,
  rawArgs: unknown,
  provenance: Provenance,
): Promise<CallToolResult> {
  const parsed = tool.inputSchema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    const reason =
      parsed.error.issues.map((issue) => issue.message).join("; ") ||
      "invalid input";
    return envelopeResult(domainError("INVALID_INPUT", reason, provenance));
  }
  let result: unknown;
  try {
    result = await tool.handler(parsed.data);
  } catch (e) {
    // errorOf rethrows unmapped exceptions: they surface as JSON-RPC internal errors.
    return envelopeResult(
      domainError(
        errorOf(e).code,
        e instanceof Error ? e.message : String(e),
        provenance,
      ),
    );
  }
  const verdict = validateEnvelope(tool.outputSchema ?? envelopeUnion, result);
  if (!verdict.ok) {
    const fallback = envelopeInvalidFallback(verdict.reason);
    throw new McpError(ErrorCode.InternalError, fallback.message, {
      code: fallback.code,
      reason: fallback.reason,
    });
  }
  return envelopeResult(result as object);
}

function envelopeResult(envelope: object): CallToolResult {
  return {
    content: [{ type: "text", text: JSON.stringify(envelope) }],
    structuredContent: envelope as Record<string, unknown>,
  };
}

export function defineMcp(
  options: McpServerOptions,
): (request: Request) => Promise<Response> {
  return async (request) => {
    const server = createStatelessServer(options);
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined, // stateless: no session affinity
      enableJsonResponse: true,
      enableDnsRebindingProtection: false,
    });
    try {
      await server.connect(transport);
      return await transport.handleRequest(request);
    } finally {
      await server.close();
    }
  };
}
