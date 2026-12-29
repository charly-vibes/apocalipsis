# Design — add-define-mcp-wrapper

## Context

Final wiring layer: composes core substrate (envelope, errors, datasets, pagination) onto the official MCP SDK handler factory. Direction-of-record: F5 — thin seam, <200 source LOC, no generator. The SDK (`@modelcontextprotocol/sdk`) and its `createMcpHandler`-style stateless factory are the only transport touchpoint.

## Goals / Non-Goals

**Goals:**
- `defineMcp({tools})` → conformant stateless handler with conventions pre-wired
- Escape hatch: official handler directly reachable
- Guardrail: size limit enforced by test

**Non-Goals:**
- Generators/manifests, custom transports, auth, session affinity (see proposal)

## Decisions

- **One composition point**: `defineMcp` wraps each tool handler in a single interceptor chain — validate return envelope → on failure use `envelopeInvalidFallback`; catch escapee exceptions → `errorOf` → domain error envelope. Order matters: validation failure wins over exception mapping (a throwing validator must not mask the fallback).
- **Tool schema type**: input schemas stay consumer-authored zod; wrapper derives wire types via the same derivation used in core — one derivation path, no divergence.
- **SDK isolation**: all SDK imports confined to `features/mcp-handler`; core never imports the SDK (keeps core testable without Workers/SDK runtime).
- **LOC guardrail as a test**: a unit test asserts the wrapper's source stays under 200 LOC — the Direction trade-off is enforced, not aspirational.
- **Statelessness preserved**: no Map/session state anywhere in the wrapper; per-request construction only.

## Risks / Trade-offs

- Wrapper API is contract surface — renames break consumers; mitigation: <200 LOC keeps surface reviewable until ≥2 real servers shape it.
- SDK protocol drift — mitigation: single import site; one dependency bump absorbs protocol changes.
- Interceptor ordering bugs (validation vs exception race) — mitigated by the ordered chain test in tasks.

## Open Questions

None.
