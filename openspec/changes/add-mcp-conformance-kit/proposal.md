# Proposal — add-mcp-conformance-kit

Tracker: apocalipsis-55f

## Why

Each portfolio server would otherwise hand-write its own tests for the same statelessness guarantees — and drift in tests means drift in guarantees. The corpus supplies the adversarial matrix; this change turns it into shared pure functions so every server's RED tests are one import away. Delivers design matrix F6.

## What Changes

- Add `src/features/conformance`: `runConformance(serverHandle)` executing the corpus adversarial matrix as pure assertions over a server handle (no network): list tools, unknown id ⇒ `NOT_FOUND`, invalid input ⇒ `INVALID_INPUT`, missing-source ⇒ not verified, dataset replacement ⇒ new version identifiable, concurrent reads ⇒ no cross-contamination, replay ⇒ byte-identical, reconnect ⇒ no session dependency, envelope-invalid ⇒ protocol fallback
- Hash ↔ bytes verification helper: dataset manifest sha256 checked against served content in CI (not per request)
- Vitest adapter: `expectConformant(serverHandle)` for consumer test suites — RED tests for new tools come from this import
- Deferred (re-entry trigger: second deployed server): CLI runner against deployed Worker URLs — same matrix, network adapter
- Non-goals: deployed-environment testing, auth flows, mutation safety (out of scope per matrix)

## Capabilities

### New Capabilities
- `conformance-matrix`: the shared adversarial assertion suite for stateless MCP servers, runnable in-process

### Modified Capabilities

(none)

## Impact

- **Apply order:** last — after all three prior changes (asserts their contracts)
- New code under `src/features/conformance`; consumes core envelope/errors/datasets/pagination contracts
- Dev-dependency only for consumers (vitest adapter); no runtime dependency added to servers
- Depends on all three prior changes (asserts their contracts); unblocks portfolio servers' TDD flow
