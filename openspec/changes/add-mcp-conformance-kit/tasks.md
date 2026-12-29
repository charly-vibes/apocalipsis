# Tasks — add-mcp-conformance-kit

## 1. Matrix core RED (`src/features/conformance`)

- [ ] 1.1 RED: handle interface accepts a reference handle built from core fixtures; `caseUnknownId` and `caseInvalidInput` pass on conforming handle, fail with named-case report on non-conforming — implement those two cases — GREEN
- [ ] 1.2 RED: `caseMissingSourceNotVerified` — any verified-status result without source fails the case — implement — GREEN
- [ ] 1.3 RED: `caseReplay` — byte-identical result+meta across replay against a pinned version (provenance echo compared; `retrieved_at` excluded) — implement — GREEN
- [ ] 1.4 RED: `caseConcurrentReads` and `caseReconnect` — no cross-contamination; fresh-handle response matches original — implement — GREEN
- [ ] 1.5 RED: `caseEnvelopeInvalidFallback` — schema-violating tool return surfaces `ENVELOPE_INVALID` protocol fallback — implement — GREEN
- [ ] 1.6 RED: `caseDatasetReplacement` — swapped dataset ⇒ new `dataset_version` identifiable in responses — implement — GREEN

## 2. Composition + reporting RED

- [ ] 2.1 RED: `runConformance(handle)` executes all cases and returns a full report naming every violated case (not first-error) — implement composer + report — GREEN
- [ ] 2.2 RED: `verifyDatasetIntegrity(source)` fails naming dataset + both hashes on mismatch, passes on match — implement CI helper — GREEN

## 3. Vitest adapter RED

- [ ] 3.1 RED: `expectConformant(handle)` fails (RED) with per-case report for a stub handle that violates all cases — implement adapter — GREEN
- [ ] 3.2 RED: `expectConformant` passes for the reference conforming handle — GREEN

## 4. Dogfood + tidy

- [ ] 4.1 Run the matrix against reference handles from the three prior changes as the kit's own suite — all green
- [ ] 4.2 Refactor: confirm no network surface in public API (import-lint); green build, export `src/features/conformance`
- [ ] 4.3 Wire espectacular contracts: `ah scenario new` for every scenario in `specs/conformance-matrix`, contracts referencing the matching vitest tests from tasks 1–3; `ah check` overlay clean before archive
