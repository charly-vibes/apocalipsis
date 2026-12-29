# Design — add-mcp-datasets-pagination

## Context

Builds directly on `add-stateless-mcp-envelope` (provenance echo, taxonomy codes). Direction-of-record: F3–F4. Two substrate modules under `src/core` — they may use `core/envelope` and `core/errors`, never features.

## Goals / Non-Goals

**Goals:**
- One dataset abstraction: bundled-JSON and R2-object sources behind a single `getDataset(source, version?)`
- Publish-time sha256 in a dataset manifest; pin-or-`STALE_DATASET`
- Deterministic offset/limit paging with cap + clamps

**Non-Goals:**
- Cursors, ETag revalidation, mutable data, write paths (see proposal)

## Decisions

- **R2 access via the worker-provided binding, no AWS SDK**: the source adapter accepts an R2 bucket binding (`env.<BUCKET>`); types come from `@cloudflare/workers-types` (type-only dependency). Alternative (AWS S3 SDK subset) rejected — adds runtime weight against the corpus cost model for zero gain inside Workers, where R2 is a native binding.
- **Manifest-carried hashes**: `dataset_version` is computed at publish/registration time and stored in the dataset manifest; the loader trusts the manifest. Per-request hashing of megabyte datasets would burn CPU budget; CI (F6) verifies hash ↔ served bytes instead. Alternative (hash per load) rejected.
- **R2 cache = global-scope promise memo per isolate**: first load per isolate fetches; concurrent loads await one in-flight fetch; cache is frozen after resolution. Global scope survives across requests on warm isolates — cost tracks isolate churn, matching the corpus cost model.
- **Pin failure = `STALE_DATASET` (retryable)**: callers experiencing a mid-flight dataset replacement are told to re-read the current version rather than receiving shifted data silently.
- **`retrieved_at` = origin fetch time, frozen with the cache**: the promise-memo stores fetch-time alongside content; cache hits serve the original `retrieved_at`, so provenance reflects data age, not cache age.
- **Pagination is a pure function** `pageItems(items, {offset, limit, cap})` → `{page, meta}` — no I/O, trivially conformance-testable; tools apply it to dataset content.
- **Clamp semantics**: `offset > total` echoes clamped `offset` in meta rather than erroring; a genuinely malformed negative/non-integer offset is `INVALID_INPUT` (taxonomy), keeping range-vs-shape distinct.

## Risks / Trade-offs

- Deploy-cadence freshness — accepted (Direction); F4-B revalidation deferred with trigger.
- Isolate-global cache means memory holds one dataset copy per isolate — bounded by Worker memory limit; datasets assumed document-scale (corpus storage routing puts megabyte+ datasets in R2, still fine).
- Offset shifts if a dataset is replaced mid-pagination without a pin — mitigated by pin echo; cursor system deliberately not built.

## Open Questions

None.
