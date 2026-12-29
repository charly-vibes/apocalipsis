# Design — add-stateless-mcp-envelope

## Context

Greenfield TypeScript library; layout contract `src/core` (substrate) vs `src/features` (capabilities that never import each other). Direction-of-record: design matrix F0–F2. Zod is chosen at Direction phase (schema-first); it is already a transitive dep of the MCP TS SDK, so bundle cost is marginal. No existing code — everything here is new.

## Goals / Non-Goals

**Goals:**
- One envelope schema, validated at runtime, emitting MCP `outputSchema`
- Provenance that cannot claim `verified` without `source`
- A single error vocabulary with exception→code mapping helpers
- Protocol fallback for envelope self-validation failures

**Non-Goals:**
- OAuth/mutation/consent fields or codes; cursors; Durable Objects (see proposal)
- HTTP/transport wiring (that is `add-define-mcp-wrapper`, F5)
- The conformance matrix (F6) — but this change ships the scenarios F6 will assert

## Decisions

- **Zod schemas are the single source of truth** (`envelopeSuccessSchema`, `envelopeErrorSchema`, `provenanceSchema`); TypeScript types and `outputSchema` JSON are derived, never hand-written. Alternative (plain TS types + helpers) rejected at Direction phase: no runtime enforcement.
- **Envelope lives in `src/core/envelope`, taxonomy in `src/core/errors`** — both substrate: every future feature may use them.
- **`errorOf(exception)` mapping table** in `core/errors`: fetch/abort → `SOURCE_UNAVAILABLE` (retryable), timeout → `SOURCE_UNAVAILABLE` (retryable), zod/schema violation on input → `INVALID_INPUT`. Unmapped exceptions rethrow — silent misclassification is worse than a loud failure.
- **Validation-failure fallback is a core function** (`envelopeInvalidFallback(reason)`), not handler logic, so F5 wires it in one call and F6 can assert it in-process. Ordering versus exception mapping is owned by the wrapper (see `add-define-mcp-wrapper` design — validation failure wins).
- **Provenance echo**: list helpers (`withItemEcho(items)`) stamp `dataset_version` per item at construction time.

## Risks / Trade-offs

- Zod lock-in — accepted (Direction decision); mitigation: schemas are the only zod touchpoint, derivation functions are pure.
- Taxonomy codes are API surface — renames are breaking; mitigation: registry export is the only public surface, codes are string-literal constants.
- Per-envelope validation costs CPU — accepted; Workers budget is generous for 5 ms-scale validation on read-only payloads.

## Open Questions

None — Direction phase resolved the material choices.
