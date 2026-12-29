# Proposal — add-mcp-datasets-pagination

## Why

Static MCPs need immutable, identifiable datasets and responses that never blow up an agent's context — but per-server implementations drift on both. The corpus fix: version-stamped datasets with a pin parameter, and offset/limit pagination with explicit bounds. Delivers design matrix F3–F4 (Direction-of-record).

## What Changes

- Add `src/core/datasets`: dataset module over bundled-JSON and R2-object sources — publish-time sha256 `dataset_version` carried in a dataset manifest; loader returns `{content, dataset_version, retrieved_at}` (loader shape; the envelope maps it to provenance)
- `getDataset(source, version?)` pin parameter: callers may pin a version; mismatch ⇒ `STALE_DATASET` error
- R2-sourced datasets fetched once per isolate into read-only global-scope cache (cost scales with isolate churn, not per request)
- Add `src/core/pagination`: offset/limit convention with default hard cap; envelope meta `{total, offset, hasMore}`; `offset > total` clamps; `total: 0` ⇒ empty result, `hasMore:false`; out-of-range pinning ⇒ `PAGINATION_OUT_OF_RANGE`
- Determinism contract: identical input + identical dataset version ⇒ identical page
- Non-goals: cursors, ETag revalidation (deferred with re-entry triggers), any mutable-data support

## Capabilities

### New Capabilities
- `versioned-datasets`: source-agnostic dataset loading with publish-time versioning, pinning, and isolate-level caching semantics
- `bounded-pagination`: deterministic offset/limit paging with hard caps and defined edge behavior

### Modified Capabilities

(none)

## Impact

- New code under `src/core/` (datasets, pagination); consumes `add-stateless-mcp-envelope` (STALE_DATASET, PAGINATION_OUT_OF_RANGE codes; provenance echo)
- New peer dependency: AWS SDK subset or R2 binding types for the R2 source adapter (worker-provided binding; no runtime SDK dependency required)
- Blocker for `add-define-mcp-wrapper` (wrapper wires these onto tools)
