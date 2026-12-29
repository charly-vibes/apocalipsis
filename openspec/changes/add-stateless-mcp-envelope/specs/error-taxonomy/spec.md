# Spec Delta — error-taxonomy

## Purpose

One stable vocabulary of domain-error codes shared by every apocalipsis-based MCP, so agents distinguish failure kinds identically across servers.

## ADDED Requirements

### Requirement: Domain errors use the shared taxonomy

Tool domain failures MUST use a code from the shared taxonomy — `NOT_FOUND`, `INVALID_INPUT`, `SOURCE_UNAVAILABLE`, `STALE_DATASET`, `PAGINATION_OUT_OF_RANGE`, `ENVELOPE_INVALID` — inside the envelope's `error {code, message, retryable}`.

#### Scenario: Unknown record is NOT_FOUND, not INVALID_INPUT
- **WHEN** a caller requests a record id that is well-formed but absent from the dataset
- **THEN** the error code is `NOT_FOUND` with `retryable:false`

#### Scenario: Malformed parameters are INVALID_INPUT
- **WHEN** a caller passes a structurally invalid argument (e.g. a non-conforming query)
- **THEN** the error code is `INVALID_INPUT` with `retryable:false`

#### Scenario: Data-source failure is distinct from input errors
- **WHEN** the underlying dataset or origin cannot be reached
- **THEN** the error code is `SOURCE_UNAVAILABLE` with `retryable:true`

### Requirement: Common exceptions map to taxonomy codes once

Mapping from low-level failures (fetch failure, timeout, schema violation) to taxonomy codes MUST exist as shared helpers, not per-server re-implementations.

#### Scenario: Fetch failure maps deterministically
- **WHEN** a tool's origin fetch throws a network error
- **THEN** the mapping helper yields `SOURCE_UNAVAILABLE`, and an equivalent failure in any portfolio server yields the same code

#### Scenario: Timeout maps to a retryable code
- **WHEN** an origin or dataset access times out
- **THEN** the mapping helper yields `SOURCE_UNAVAILABLE` with `retryable:true` — never `NOT_FOUND`

#### Scenario: Caller errors still identify the served edition
- **WHEN** a domain error is produced for a caller-side condition (e.g. `INVALID_INPUT`)
- **THEN** the error envelope still carries provenance echoing the currently served `dataset_version`

### Requirement: Transport faults stay protocol-level

Only envelope-self-validation failures (and true transport faults) use protocol-level errors; every domain condition MUST travel inside the envelope.

#### Scenario: Envelope validation failure is the only envelope-shaped protocol error
- **WHEN** an envelope fails self-validation
- **THEN** the protocol error body uses `ENVELOPE_INVALID` and no other domain condition produces a protocol-level error

### Requirement: Not-now boundary

The taxonomy MUST NOT contain mutation- or consent-related codes until a mutating consumer demands them.

#### Scenario: No mutation codes in the registry
- **WHEN** the taxonomy registry is enumerated
- **THEN** it contains no consent, approval, or mutation codes
