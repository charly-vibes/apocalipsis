# Proposal — add-define-mcp-wrapper

Tracker: apocalipsis-qyq

## Why

Without a single opinionated seam, every server re-wires envelope validation, error mapping, pagination and dataset loading onto `createMcpHandler` by hand — recreating exactly the drift apocalipsis exists to prevent. Delivers design matrix F5: a thin `defineMcp({tools})` registry that wires F0–F4 conventions onto the official SDK, staying deliberately under framework weight.

## What Changes

- Add `src/features/mcp-handler`: `defineMcp({tools, dataset?})` producing a standard MCP server request handler that delegates to the official `createMcpHandler`
- Tool registration: each tool declares name, description, input schema, and a handler returning an envelope; `defineMcp` wires outputSchema emission, envelope validation with `ENVELOPE_INVALID` protocol fallback, `errorOf` mapping for escapee exceptions, and pagination/dataset helpers
- Raw-handler escape hatch: the official handler remains directly reachable — the wrapper adds no transport logic of its own
- Size guardrail: wrapper stays < 200 source LOC (excluding tests/type declarations); anything beyond wiring is rejected from this change
- Non-goals: server generators, config-driven manifests, custom transports, auth

## Capabilities

### New Capabilities
- `mcp-handler-binding`: single registration seam binding envelope/error/pagination/dataset conventions onto the official MCP request handler

### Modified Capabilities

(none)

## Impact

- **Apply order:** after `add-stateless-mcp-envelope` and `add-mcp-datasets-pagination`, before `add-mcp-conformance-kit`
- New code under `src/features/mcp-handler`; imports `core/envelope`, `core/errors`, `core/datasets`, `core/pagination`
- New dependency: the official MCP TypeScript SDK (`@modelcontextprotocol/sdk`) — the only transport touchpoint in the library
- Requires `add-stateless-mcp-envelope` and `add-mcp-datasets-pagination` (wires their contracts)
