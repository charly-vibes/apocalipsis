// Purpose: Versioned dataset loading over bundled or R2 sources.
// Responsibilities: DatasetManifest/DatasetSource types, getDataset with pin-or-STALE_DATASET, isolate-global R2 promise-memo cache with origin-frozen retrieved_at.
// Rationale: publish-time manifest sha256 avoids per-request hashing; R2 cost is bounded to isolate churn via one fetch per isolate, no SDK.
import type { R2Bucket } from "@cloudflare/workers-types";

export type DatasetManifest = {
  dataset_version: string;
  edition_date: string;
  sha256: string;
};

export type BundledDatasetSource = {
  kind: "bundled";
  name: string;
  manifest: DatasetManifest;
  content: unknown;
  /** Registration-time retrieval timestamp; defaults to manifest.edition_date. */
  retrieved_at?: string;
};

export type R2DatasetSource = {
  kind: "r2";
  name: string;
  key: string;
  bucket: R2Bucket;
  manifest: DatasetManifest;
};

export type DatasetSource = BundledDatasetSource | R2DatasetSource;

// Mirrors errors.ts RETRYABLE_BY_CODE.STALE_DATASET: pin failure tells the caller to re-read.
export type StaleDatasetError = {
  code: "STALE_DATASET";
  message: string;
  retryable: true;
};

export type DatasetResult<T> =
  | { ok: true; content: T; dataset_version: string; retrieved_at: string }
  | { ok: false; error: StaleDatasetError };

type R2CacheEntry = { bytes: Uint8Array; retrieved_at: string };

// Isolate-global promise memo: one in-flight fetch, frozen after resolution.
const r2Cache = new Map<string, Promise<R2CacheEntry>>();

function cacheKey(source: R2DatasetSource): string {
  return `${source.name}:${source.key}:${source.manifest.dataset_version}`;
}

async function fetchR2(source: R2DatasetSource): Promise<R2CacheEntry> {
  const object = await source.bucket.get(source.key);
  if (!object) throw new Error(`R2 object not found: ${source.key}`);
  const bytes = new Uint8Array(await object.arrayBuffer());
  return { bytes, retrieved_at: new Date().toISOString() };
}

function loadR2(source: R2DatasetSource): Promise<R2CacheEntry> {
  const key = cacheKey(source);
  let entry = r2Cache.get(key);
  if (!entry) {
    entry = fetchR2(source);
    // A failed fetch must not poison the isolate cache forever.
    entry.catch(() => r2Cache.delete(key));
    r2Cache.set(key, entry);
  }
  return entry;
}

// Pin mismatch yields STALE_DATASET instead of silently serving shifted data.
export async function getDataset<T = unknown>(
  source: DatasetSource,
  pinnedVersion?: string,
): Promise<DatasetResult<T>> {
  const version = source.manifest.dataset_version;
  if (pinnedVersion !== undefined && pinnedVersion !== version) {
    return {
      ok: false,
      error: {
        code: "STALE_DATASET",
        message: `pinned dataset version ${pinnedVersion} is no longer served; serving ${version}; re-read the dataset`,
        retryable: true,
      },
    };
  }
  if (source.kind === "bundled") {
    return {
      ok: true,
      content: source.content as T,
      dataset_version: version,
      retrieved_at: source.retrieved_at ?? source.manifest.edition_date,
    };
  }
  const entry = await loadR2(source);
  return {
    ok: true,
    content: JSON.parse(new TextDecoder().decode(entry.bytes)) as T,
    dataset_version: version,
    retrieved_at: entry.retrieved_at,
  };
}
