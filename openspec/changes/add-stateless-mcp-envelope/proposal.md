# Proposal — add-stateless-mcp-envelope

Tracker: apocalipsis-2gw

## Why

Every stateless MCP server in the portfolio re-implements the same tool-result plumbing — ad-hoc result shapes, per-server error vocabularies, no provenance guarantees — and implementations drift apart. The corpus research is unambiguous: the envelope is where "missing source ⇒ cannot claim verified" becomes a guarantee instead of a comment, and agents only benefit when all servers speak one result/error vocabulary. This change delivers the core substrate (design matrix F0–F2, Direction-of-record).

## What Changes

- Add `src/core/envelope`: F0 unified envelope schema — success shape `{ok:true, result, provenance, meta}` and domain-error shape `{ok:false, error, provenance}` — as Zod schemas (F1-B, schema-first)
- Provenance `{source, edition_date, retrieved_at, dataset_version, status}` validated on every envelope; `outputSchema` emitted from the same schemas for MCP structured-output
- List items carry a `dataset_version` echo (corpus: provenance with every result)
- Validation-failure path: an envelope that fails its own schema never ships; handler falls back to protocol-level JSON-RPC -32603 with `{code:"ENVELOPE_INVALID"}`
- Add `src/core/errors`: shared error taxonomy (`NOT_FOUND`, `INVALID_INPUT`, `SOURCE_UNAVAILABLE`, `STALE_DATASET`, `ENVELOPE_INVALID`, `PAGINATION_OUT_OF_RANGE`) + exception→code mapping helpers; domain errors travel inside the envelope, transport faults stay protocol-level
- Non-goals (per design matrix): OAuth, mutation/consent codes, cursors, Durable Objects

## Capabilities

### New Capabilities
- `tool-envelope`: unified result envelope with runtime-validated provenance and emitted outputSchema
- `error-taxonomy`: stable cross-portfolio vocabulary for domain errors, mapped from common exceptions

### Modified Capabilities

(none — greenfield library, no deployed specs yet)

## Impact

- New code under `src/core/` (envelope, errors); no existing code affected (greenfield)
- New dependency: `zod` (already a transitive dep of the MCP TS SDK — marginal bundle cost)
- Sets the contract surface later consumed by `add-define-mcp-wrapper` (F5) and `add-mcp-conformance-kit` (F6)
