---
reviews: 2026-12-29-apocalipsis-design-matrix-main-features-direc.md
verdict: pass
---

# Rule of 5 findings — 4 OpenSpec change proposals (2026-12-29)
Run: VERIFIED (TypeSafe jev). HIGH lens closed EMPTY: 2 reviewer claims dropped (1 fabricated, 1 contradicted) — measured FP 2/2 on that lens; META below. 11 kept findings: 5 MEDIUM, 6 LOW, all UNVERIFIED (below verify line).

## MEDIUM
- CORR-002 + CLAR-002 — add-mcp-datasets-pagination: proposal says "AWS SDK subset or R2 binding types … no runtime SDK dependency required" (self-contradicting) and design never resolves the adapter dependency choice.
- EDGE-001 — bounded-pagination spec: negative/non-integer offset ⇒ INVALID_INPUT lives only in tasks 2.3, not in the spec requirement (spec-task mismatch).
- EDGE-005 — versioned-datasets: `retrieved_at` semantics for isolate-cached loads (fetch time vs load time) unspecified.
- EXCL-001 — all four tasks.md: no task wires espectacular contract TOMLs (ah scenario new) though the overlay already reports no-toml scenarios; archive would stall on unwired contracts.

## LOW
DRAFT-001 (apply order prose-only, no machine-readable ordering) · CORR-001 (meta "possibly empty fields omitted" vague) · CORR-007 (timeout THEN doesn't name the code) · CLAR-004 (validation-vs-exception ordering rationale lives in change 3, referenced change 1) · EDGE-006 (provenance dataset_version on caller-error envelopes unspecified) · EDGE-007 (limit:0 semantics unspecified)

## META (reviewer)
- META-1 CRITICAL: initial HIGH CORR-003 (package-identity false-statement) was **fabricated** — the artifact's "createMcpHandler-style" hedge doesn't make the attribution I claimed. Dropped; FP counted.
- META-2: corrected re-submission also dropped (contradicted 0.47). Residual recommendation (not a finding): change 3 should name the concrete factory (Cloudflare agents `createMcpHandler` per corpus vs SDK McpServer wiring) — Direction F5 names createMcpHandler explicitly.
- Severity REVIEW_REQUIRED notes: DRAFT-001 (confirmed 0.76 < gate), EXCL-001 (confirmed 0.26 < gate) — kept at declared severity.

