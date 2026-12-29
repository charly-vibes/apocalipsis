# Spec Delta — versioned-datasets

## Purpose

Load immutable datasets from bundled or R2 sources with publish-time versioning so every response can identify — and callers can pin — the exact data edition served.

## ADDED Requirements

### Requirement: Every dataset load is version-stamped

Loading a dataset MUST yield `{content, dataset_version, retrieved_at}` where `dataset_version` is the publish-time sha256 recorded in the dataset manifest.

#### Scenario: Bundled dataset carries its published version
- **WHEN** a bundled-JSON dataset that was registered with a manifest hash is loaded
- **THEN** the returned `dataset_version` equals the manifest's sha256

#### Scenario: R2 dataset identifies its object edition
- **WHEN** an R2-sourced dataset is loaded on a fresh isolate
- **THEN** the returned `dataset_version` equals the version recorded for that object in its manifest

#### Scenario: retrieved_at reflects origin retrieval, not cache reuse
- **WHEN** a dataset loaded on one request is served from the isolate cache to later requests
- **THEN** `retrieved_at` remains the original origin fetch time for every served copy, not the cache-hit time

### Requirement: Callers can pin a dataset version

`getDataset(source, version?)` MUST accept a pin; when the served version differs from the pin, loading MUST fail with `STALE_DATASET` rather than silently returning different data.

#### Scenario: Pinned version matches — data flows
- **WHEN** a caller pins the currently served version
- **THEN** the load succeeds and carries that version

#### Scenario: Pinned version no longer served — explicit staleness
- **WHEN** a dataset is replaced between calls and a stale pin is presented
- **THEN** the load fails with a `STALE_DATASET` domain error (retryable) instead of shifting data under the caller

### Requirement: R2 reads are bounded by isolate lifetime, not per request

R2-sourced datasets MUST be fetched once per isolate into a read-only global-scope cache; concurrent and subsequent requests on that isolate MUST NOT re-fetch nor mutate the cache.

#### Scenario: Concurrent reads share one fetch
- **WHEN** multiple simultaneous requests load the same R2 dataset on one isolate
- **THEN** exactly one origin fetch occurs and all receive identical content

#### Scenario: Replay yields identical bytes
- **WHEN** the same dataset is loaded twice on the same isolate
- **THEN** both loads return byte-identical content and the same version

### Requirement: Not-now boundary

The dataset module MUST NOT implement ETag revalidation or any post-deploy freshness mechanism.

#### Scenario: No per-request revalidation
- **WHEN** a dataset is loaded twice within one isolate lifetime
- **THEN** no conditional GET or origin revalidation occurs on the second load
