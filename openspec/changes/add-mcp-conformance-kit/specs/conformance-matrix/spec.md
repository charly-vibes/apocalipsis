# Spec Delta — conformance-matrix

## Purpose

One shared adversarial assertion suite proving a server's stateless-MCP guarantees in-process, so portfolio servers inherit — rather than re-derive — their test coverage.

## ADDED Requirements

### Requirement: The corpus adversarial matrix runs in-process

`runConformance(serverHandle)` MUST execute the full matrix as pure assertions over a server handle — no network, no deployed environment: tool listing, unknown id, invalid input, missing-source ⇒ not verified, dataset replacement, concurrent reads, replay determinism, reconnect, envelope-invalid fallback.

#### Scenario: Unknown id fails conformance unless NOT_FOUND
- **WHEN** the matrix probes a tool with a well-formed but absent record id
- **THEN** it passes only if the response is a `NOT_FOUND` domain error inside the envelope

#### Scenario: Missing source cannot claim verified
- **WHEN** the matrix checks any successful result
- **THEN** it passes only if the result carries provenance with `source` present whenever `status` is `verified`

#### Scenario: Replay must be byte-identical
- **WHEN** the matrix replays an identical request against the same dataset version
- **THEN** it passes only if both responses are identical

#### Scenario: Reconnect needs no session
- **WHEN** the matrix simulates a client reconnect (fresh handle, same request)
- **THEN** it passes only if the response matches the original — no protocol session dependency

### Requirement: Manifest hashes are verified against served bytes in CI

The kit MUST provide a verification helper asserting a dataset's manifest sha256 matches its served bytes — for CI runs, not per request.

#### Scenario: Hash mismatch fails loudly
- **WHEN** served content does not hash to the manifest's recorded version
- **THEN** verification fails naming the dataset and both hashes

### Requirement: Consumers integrate via one vitest assertion

New servers MUST be able to write their RED tests as `expectConformant(serverHandle)` — one import, one assertion, full matrix.

#### Scenario: RED before implementation
- **WHEN** a consumer adds `expectConformant(handle)` for a not-yet-implemented tool
- **THEN** the test fails (RED) with a report naming each unmet matrix case

### Requirement: Not-now boundary

The kit MUST NOT include a network/deployed-environment runner until a second deployed server exists.

#### Scenario: No network surface
- **WHEN** the kit's public API is enumerated
- **THEN** it contains only in-process functions over server handles — no URL fetching, no deploy targets
