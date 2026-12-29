---
reviews: 2026-12-29-apocalipsis-design-matrix-main-features-direc.md
verdict: needs-work
---

# Issue review (tracer-bullet, Rule of 5) — apocalipsis tracker (2026-12-29)
Scope: 8 issues (4 apply chain, 3 infra bugs, 1 closed umbrella). Advisory — no tickets edited.

## PASS 0 (mechanical)
- PRE-001 MEDIUM ×8: no metadata.files on any issue (incl. infra bugs)
- PRE-003 HIGH ×7 open: no base_commit anchor
- PRE-005 HIGH ×8: no estimated_minutes / estimate
- PRE-007: no abandoned claims. No cycles. dep tree verified manually (chain correct).

## PASS 1 (clarity)
- CLRT-001 LOW ×4 apply: stated task counts off by one vs tasks.md (2gw 13→14, 6a5 9→10, qyq 8→9, 55f 12→13) — factual drift, E1 verified by grep.

## PASS 2 (scope)
- Tracer-bullet shape GOOD: each apply ticket lands a tested module end-to-end; no horizontal leakage.
- SCOPE-001 LOW: 2gw bundles scaffold + F0-F2 (14 tasks) — defensible (nothing importable without scaffold) but the largest slice; tag complexity:l or split scaffold.

## PASS 3 (dependencies)
- Chain 2gw→6a5→qyq→55f is real (code+fixture dependencies), not phase-gate artifact. Infra tickets independent. No findings.

## PASS 4 (alignment)
- ALIGN-001 MEDIUM ×4: bodies cite openspec change paths but not the Direction-of-record (wai design matrix) nor the review records — fresh-agent traceability gap.
- Task-count drift (CLRT-001) is also an alignment defect.

## PASS 5 (executability)
- EXEC-001 HIGH ×4: no lane (afk) or complexity (s/m/l) tags on apply tickets — not schedulable by lane rules.
- EXEC-002 HIGH ×4: no inline machine-checkable Must gate + Meter command (suggest: "Meter: npx vitest run green && spk lint openspec exit 0 && ah check --changes <name> 0 no-toml").
- EXEC-003 MEDIUM ×2 (2gw, qyq): no anti-goals despite public-API surface (no custom transports, no generator, no extra deps).
- EXEC-005 MEDIUM ×4: pass-to-pass regression suite unnamed (prior chain ticket's tests stay green).
- EXEC-004 LOW: file-headers criterion absent (src files should carry Purpose/Rationale headers; skill exists).

## Verdict: NEEDS_UPDATES — slices excellent, mechanical metadata debt only.

