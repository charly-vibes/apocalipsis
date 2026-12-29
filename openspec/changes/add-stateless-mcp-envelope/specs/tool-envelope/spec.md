# Spec Delta — tool-envelope

## Purpose

Define the single result envelope every apocalipsis-based MCP tool returns, with runtime-validated provenance, so results are uniform across servers and never claim verification without a source.

## ADDED Requirements

### Requirement: Every tool result uses the unified envelope shape

Tool results MUST be returned in exactly one envelope shape: success `{ok:true, result, provenance, meta}` or domain error `{ok:false, error, provenance}` — never a bare payload.

#### Scenario: Successful tool call returns the success shape
- **WHEN** a tool completes and produces a payload
- **THEN** the response is `{ok:true, result, provenance, meta}` where `meta` is always present as an object; its pagination fields appear only for list-shaped tools

#### Scenario: Domain failure returns the error shape, never a thrown protocol fault
- **WHEN** a tool determines the request cannot be satisfied from its data (e.g. unknown record id)
- **THEN** the response is `{ok:false, error:{code,message,retryable}, provenance}` and no JSON-RPC error is emitted for this domain condition

### Requirement: Provenance is validated on every envelope

The envelope MUST carry `provenance {source, edition_date, retrieved_at, dataset_version, status}` and the envelope MUST be schema-validated before it is returned; `status:"verified"` MUST be impossible when `source` is missing.

#### Scenario: Missing source cannot claim verified
- **WHEN** an envelope is constructed with `status:"verified"` but no `source`
- **THEN** construction is rejected — the envelope never reaches the wire

#### Scenario: Invalid envelope falls back to the protocol level
- **WHEN** an envelope fails its own schema validation at return time
- **THEN** the handler returns a protocol-level internal error with body code `ENVELOPE_INVALID` and does NOT return the failing envelope

### Requirement: Provenance survives item-level slicing

For list-shaped results, the envelope carries the full provenance object and every list item MUST carry a `dataset_version` echo.

#### Scenario: Page slicing preserves dataset identity
- **WHEN** a consumer takes a single item out of a paginated list result
- **THEN** that item still identifies the dataset version it came from

#### Scenario: Emitted output schema matches the envelope
- **WHEN** a server registers a tool using the envelope
- **THEN** the tool's outputSchema is derived from the envelope schemas, not hand-written separately

### Requirement: Not-now boundary

The envelope MUST NOT carry mutation/consent fields; no capability adjoins them until a mutating consumer exists (design matrix F0 non-goal).

#### Scenario: No consent fields in schema
- **WHEN** the envelope schemas are inspected
- **THEN** they contain no consent, approval, or mutation-related fields
