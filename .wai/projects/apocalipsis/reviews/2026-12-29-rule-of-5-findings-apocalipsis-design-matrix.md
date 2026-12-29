---
reviews: 2026-12-29-apocalipsis-design-matrix-main-features-direc.md
verdict: needs-work
---

# Rule of 5 findings — apocalipsis design matrix (main features)
Artifact: .wai/projects/apocalipsis/designs/2026-12-29-apocalipsis-design-matrix-main-features-direc.md
Run: VERIFIED (TypeSafe jev-1.14.0, 3/3 HIGH verified, 0 dropped, FP=0%)

## Verified HIGH (blocking for Direction-of-record)
- [DRAFT-001] HIGH — Overall vs F1/F2/F3/F4 (absence, E1, jev 0.99): no unified envelope schema section reconciling F1 `{result, source, edition_date, retrieved_at, dataset_version, status}` with F4 `{content, dataset_version, retrieved_at}` while F2/F3 both place fields "inside the envelope"/"envelope meta".
- [CORR-002] HIGH — F3 Trade-offs (absence, E1, jev 0.92; severity META-1 pending re-rate): "mitigated by F4 version pinning" references a mechanism selected-F4 never defines.
- [EDGE-003] HIGH — F1 B / F2 taxonomy (absence, E1, jev 0.99): "every result validated" has no defined failure path or taxonomy code for when envelope validation itself fails.

## MEDIUM
- CORR-001 (false-statement, E1): F1 bundle-cost definition cites "128 MB memory, tight CPU ms" — script-size limit is the actual bundle pressure; memory/CPU are runtime limits.
- CORR-003 (presence, E1): F4-A cost "R2 ops per deploy only" vs cold-start "one R2 GET (remote)" — caching semantics unstated.
- CLAR-002: A/B labels collide across features; cross-references require per-feature decoding.
- EDGE-001: taxonomy completeness vs mutating tools unstated (scope excludes them; F1 is the contract surface).
- EDGE-002: provenance granularity under pagination (per-page vs per-result) unspecified.

## LOW
CORR-005 (F6 CI-cost "n/a" for SQ) · CLAR-001 (status line) · CLAR-003 ("~$5/mo" undefined referent) · CLAR-004 ("<200 LOC" unit) · EDGE-004 (empty-dataset pagination) · EDGE-005 (hash-time vs served-bytes) · EXCL-001 (summary omits deferral triggers) · EXCL-002 (G/Y/R not tied to cells)

## META
- META-1: jev severity_CORR-002 = downgrade (0.52/0.42, conf 0.28) — possibly MEDIUM; original HIGH kept, pending editor re-rate.

