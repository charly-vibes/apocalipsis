# Tasks — add-mcp-datasets-pagination

## 1. Dataset module RED (`src/core/datasets`)

- [ ] 1.1 RED: `getDataset(bundledSource)` returns `{content, dataset_version, retrieved_at}` with version equal to the registered manifest sha256 — implement manifest registry + bundled loader — GREEN
- [ ] 1.2 RED: pin honored when version matches; `STALE_DATASET` (retryable, via taxonomy) when it does not — implement pin check — GREEN
- [ ] 1.3 RED: `getDataset(r2Source)` performs exactly one fetch per isolate for concurrent loads; second sequential load does not re-fetch and returns byte-identical content — implement global-scope promise-memo cache — GREEN (simulated R2 binding in tests)

## 2. Pagination RED (`src/core/pagination`)

- [ ] 2.1 RED: `pageItems(items, {offset, limit, cap})` caps oversized limits; meta `{total, offset, hasMore}` exact at boundary — implement — GREEN
- [ ] 2.2 RED: empty dataset ⇒ `{total:0, offset:0, hasMore:false}`; `offset > total` clamps and echoes clamped offset — implement — GREEN
- [ ] 2.3 RED: malformed offset (negative, non-integer) yields `INVALID_INPUT` domain error, distinct from range clamp — implement — GREEN

## 3. Integration with envelope

- [ ] 3.1 RED: paged list envelope carries full provenance plus per-item `dataset_version` echoes (withItemEcho composition) — implement composition helper — GREEN
- [ ] 3.2 RED: replay determinism assertion — same request ×2 against same version ⇒ byte-identical envelope — implement as exported fixture (F6 groundwork) — GREEN

## 4. Tidy

- [ ] 4.1 Refactor: extract shared R2-source type, dedupe cache logic; green build, exports `src/core/datasets`, `src/core/pagination`
- [ ] 4.2 Wire espectacular contracts: `ah scenario new` for every scenario in `specs/versioned-datasets` + `specs/bounded-pagination`, contracts referencing the matching vitest tests from tasks 1–3; `ah check` overlay clean before archive
