// Purpose: Contract tests for versioned dataset loading (spec: versioned-datasets).
// Responsibilities: manifest-carried version, pin-or-STALE_DATASET, R2 one-fetch promise-memo cache with origin-frozen retrieved_at.
// Rationale: exactly one origin fetch per isolate and frozen origin timestamps are the cost/freshness contract; a simulated R2 binding keeps tests deterministic.
import { afterEach, describe, expect, it, vi } from "vitest";
import type { R2Bucket } from "@cloudflare/workers-types";
import { getDataset, type DatasetSource } from "../src/core/datasets";

// sha256-shaped publish-time hash; dataset_version IS the manifest sha256.
const SHA = "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08";
const manifest = {
  dataset_version: SHA,
  edition_date: "2026-12-01",
  sha256: SHA,
};

function bundledSource(
  overrides?: Partial<Extract<DatasetSource, { kind: "bundled" }>>,
): DatasetSource {
  return {
    kind: "bundled",
    name: "letters",
    manifest,
    content: { letters: ["a", "b", "c"] },
    ...overrides,
  };
}

type Counter = { fetches: number };

function simulatedBucket(bytes: Uint8Array, counter: Counter, keys: string[] = []): R2Bucket {
  return {
    get: async (key: string) => {
      counter.fetches += 1;
      keys.push(key);
      return { arrayBuffer: async () => bytes };
    },
  } as unknown as R2Bucket;
}

function r2Source(name: string, bucket: R2Bucket): DatasetSource {
  return { kind: "r2", name, key: "datasets/letters.json", bucket, manifest };
}

const bytes = new TextEncoder().encode(JSON.stringify({ letters: ["a", "b", "c"] }));

describe("datasets: bundled", () => {
  it("carries its published version, the manifest sha256", async () => {
    const res = await getDataset(bundledSource());
    if (!res.ok) throw new Error(`expected success, got ${res.error.code}`);
    expect(res.dataset_version).toBe(manifest.sha256);
    expect(res.content).toEqual({ letters: ["a", "b", "c"] });
    expect(res.retrieved_at).toBe(manifest.edition_date);
  });

  it("honors a caller-provided registration retrieved_at over edition_date", async () => {
    const src = bundledSource({ retrieved_at: "2026-12-15T00:00:00Z" });
    const res = await getDataset(src);
    if (!res.ok) throw new Error(`expected success, got ${res.error.code}`);
    expect(res.retrieved_at).toBe("2026-12-15T00:00:00Z");
  });

  it("pin honored when it matches the served version", async () => {
    const res = await getDataset(bundledSource(), SHA);
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.dataset_version).toBe(SHA);
  });

  it("stale pin yields retryable STALE_DATASET naming expected vs got, never throws", async () => {
    const res = await getDataset(bundledSource(), "older-hash");
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("STALE_DATASET");
      expect(res.error.retryable).toBe(true);
      expect(res.error.message).toContain("older-hash");
      expect(res.error.message).toContain(SHA);
    }
  });
});

describe("datasets: r2", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("concurrent loads share exactly one origin fetch with identical content", async () => {
    const counter: Counter = { fetches: 0 };
    const keys: string[] = [];
    const source = r2Source("r2-concurrent", simulatedBucket(bytes, counter, keys));
    const [a, b] = await Promise.all([getDataset(source), getDataset(source)]);
    expect(counter.fetches).toBe(1);
    expect(keys).toEqual(["datasets/letters.json"]);
    expect(a).toEqual({
      ok: true,
      content: { letters: ["a", "b", "c"] },
      dataset_version: SHA,
      retrieved_at: expect.any(String),
    });
    expect(b).toEqual(a);
  });

  it("sequential second load does not re-fetch and stays byte-identical", async () => {
    const counter: Counter = { fetches: 0 };
    const source = r2Source("r2-sequential", simulatedBucket(bytes, counter));
    const first = await getDataset(source);
    const second = await getDataset(source);
    expect(counter.fetches).toBe(1);
    expect(second).toEqual(first);
    if (!first.ok) throw new Error("expected success");
    expect(first.content).toEqual({ letters: ["a", "b", "c"] });
  });

  it("retrieved_at is frozen at origin fetch, not cache-hit time", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-29T00:00:00Z"));
    const counter: Counter = { fetches: 0 };
    const source = r2Source("r2-frozen", simulatedBucket(bytes, counter));
    const first = await getDataset(source);
    vi.setSystemTime(new Date("2027-06-01T00:00:00Z"));
    const second = await getDataset(source);
    if (!first.ok || !second.ok) throw new Error("expected success");
    expect(counter.fetches).toBe(1);
    expect(first.retrieved_at).toBe("2026-12-29T00:00:00.000Z");
    expect(second.retrieved_at).toBe(first.retrieved_at);
  });

  it("r2 bytes parse to the JSON document under the manifest version", async () => {
    const res = await getDataset(
      r2Source("r2-parse", simulatedBucket(bytes, { fetches: 0 })),
    );
    if (!res.ok) throw new Error(`expected success, got ${res.error.code}`);
    expect(res.content).toEqual({ letters: ["a", "b", "c"] });
    expect(res.dataset_version).toBe(SHA);
  });
});
