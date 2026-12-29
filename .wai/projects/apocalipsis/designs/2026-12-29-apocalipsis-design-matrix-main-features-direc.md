# Apocalipsis design matrix — main features (Direction, Phase 4)

Status: draft (Direction, Phase 4) · Reviewed: Rule-of-5 (TypeSafe-verified), verdict needs-work → revised 2026-12-29 · Input: research "Stateless MCP deployment on Cloudflare (corpus)", design "Apocalipsis crate shape" · Consumers: stateless MCP servers on Cloudflare Workers

Convention: approach labels are feature-scoped — `F1-A` is not `F2-A`; cross-references always use the scoped form.

## Scope recap

### In scope
- Public, read-only, stateless MCPs deployed statically (Workers, `createMcpHandler`)
- Shared: envelope+provenance, errors, bounded responses, versioned datasets, handler wrapper, conformance kit

### Out of scope (non-goals)
- OAuth/customer-specific MCPs, stateful workflows, Durable Objects, Rust/Wasm kernels
- Status quo column below = what an MCP author does today with the raw MCP TS SDK, no apocalipsis

## F0 — Unified envelope schema

One envelope, four views; every feature below is a view of this single schema:

```
// success
{ ok: true,
  result,                                  // F1: the tool's answer
  provenance: { source, edition_date, retrieved_at, dataset_version, status },  // F1: mandatory, validated
  meta: { total?, offset?, hasMore?,       // F3: pagination (present for list tools)
          pinned_dataset_version? }        // F3×F4: echo of a pinned version, see F4
}

// domain error (never thrown; never uses the success shape)
{ ok: false,
  error: { code, message, retryable },     // F2: code from shared taxonomy
  provenance: { ..., dataset_version },    // F2: when the failure is dataset-related
}
```

- F4's `{content, dataset_version, retrieved_at}` is the **loader return**, not the wire shape. The loader hash feeds `provenance.dataset_version`; the tool supplies `source`, `edition_date`, `status` from its dataset manifest; `content` becomes `result` (or list items).
- **Read-only scope:** the envelope carries no mutation/consent fields by design. If a mutating consumer ever appears, that is a new envelope view with its own codes (`CONSENT_REQUIRED`, …) — not an extension of this one.
- **Provenance granularity:** full `provenance` object per envelope (per page); each list item additionally carries a `dataset_version` echo, so provenance survives item-level slicing (corpus: "return provenance with every result").

## F1 — Tool-result envelope + provenance contract

| Criterion | Status Quo (raw SDK) | F1-A: typed helpers `ok()/withProvenance()` | F1-B: schema-first envelope (Zod) |
|---|---|---|---|
| Provenance enforced at runtime | none — convention only | none — types compile away | every result validated; missing source ⇒ cannot claim verified |
| Uniformity across portfolio servers | each server reinvents | convention, no enforcement | enforced by shared schema |
| MCP structured-output compat (outputSchema) | hand-written JSON Schema | hand-written | emitted from the same Zod schema |
| Bundle cost | 0 | ~0 KB | ~0 marginal — zod already ships in MCP TS SDK |
| Corpus conformance test "missing source ⇒ cannot claim verified" | fails | unenforced | testable in one place |

### Criteria definitions
- **Provenance enforced at runtime**: F0 wire contract `{source, edition_date, retrieved_at, dataset_version, status}` validated per envelope
- **Bundle cost**: Worker script-size cap (gzip) is the binding constraint for bundles; runtime memory (128 MB) bounds *data*, not bundle size. Zod adds ~nothing — already a transitive dep of the MCP TS SDK.

### Assessment key
- Green: desirable · Yellow: acceptable with trade-offs · Red: problematic
- Justification: F1-B green (uniformity *with enforcement*) · F1-A yellow (convention only, no guarantee) · SQ red (per-server drift)

| | SQ | F1-A | F1-B |
|---|---|---|---|
| Assessment | Red | Yellow | Green |

### Decision
**Selected:** F1-B — schema-first envelope.
**Rationale:** the envelope's whole value is uniformity *with enforcement*; runtime validation is where "cannot claim verified" becomes a guarantee instead of a comment.
**Trade-offs accepted:** schema authoring cost per tool; zod lock-in (already an SDK transitive dep).
**Validation-failure path:** if an envelope fails its own schema, the handler MUST NOT return it; it falls back to a protocol-level JSON-RPC error (code -32603) with body `{code: "ENVELOPE_INVALID"}` — counted and alertable. This path is itself a conformance case (F6).

## F2 — Error mapping

| Criterion | Status Quo (throw / JSON-RPC codes) | F2-A: ad-hoc error payloads per tool | F2-B: shared taxonomy + mapping helpers |
|---|---|---|---|
| Agent comprehension (AIX) | JSON-RPC error rendering varies by client | inconsistent shapes confuse tool selection | one shape, one registry of codes |
| Explicit not-found | code -32602/-32601 overloads | per-server spelling | `NOT_FOUND` distinct from `INVALID_INPUT` |
| Domain vs transport separation | mixed — domain failures look like protocol faults | separated, unstandardized | separated + standardized |
| Mapping of common failures (fetch fail, timeout, schema invalid) | rewritten per server | copied per server | helpers: exception → code once |

### Criteria definitions
- **Agent comprehension**: does an agent see a stable, distinguishable error vocabulary across all portfolio MCPs
- **Taxonomy**: `NOT_FOUND`, `INVALID_INPUT`, `SOURCE_UNAVAILABLE`, `STALE_DATASET`, `ENVELOPE_INVALID` (self-validation failure, see F1), `PAGINATION_OUT_OF_RANGE`. Mutation/consent codes deliberately absent — read-only scope (F0).

| | SQ | F2-A | F2-B |
|---|---|---|---|
| Assessment | Red | Yellow | Green |
| Justification | domain faults indistinguishable from protocol faults | works, vocabularies drift | stable cross-portfolio vocabulary |

### Decision
**Selected:** F2-B — shared error taxonomy + exception→code mapping helpers; domain errors travel *inside* the F0 envelope (`ok:false`), transport faults stay protocol-level, envelope-self-validation failures use the F1 protocol fallback.
**Trade-offs accepted:** taxonomy governance (codes are API surface; renames are breaking).

## F3 — Bounded responses / pagination

| Criterion | Status Quo (truncate + text note) | F3-A: offset/limit + envelope meta `{total, offset, hasMore}` | F3-B: opaque cursors |
|---|---|---|---|
| Replay determinism (identical input+dataset ⇒ identical result) | truncated silently | deterministic within a dataset version | deterministic, but cursor semantics overkill for immutable data |
| Context protection (corpus: bounded responses) | partial — silent truncation misleads | explicit hasMore + hard cap | explicit |
| Fit for static/versioned datasets | poor | good — offsets stable per version | designed for mutable data (out of scope) |
| Client complexity | none | none (plain params) | clients must persist tokens |
| Edge behavior | undefined | `total: 0` ⇒ empty result, `hasMore:false`; `offset > total` clamps to `total` | n/a by design |

| | SQ | F3-A | F3-B |
|---|---|---|---|
| Assessment | Red | Green | Yellow |
| Justification | silent truncation misleads agents | deterministic + zero client cost | solves mutability we don't have |

### Decision
**Selected:** F3-A — offset/limit + default hard cap in envelope meta.
**Trade-offs accepted:** mid-flight dataset replacement could shift offsets — mitigated by the F4 pin parameter (`getDataset(version)` + `pinned_dataset_version` echo in meta), which makes "same version" checkable instead of implied; revisit cursors (F3-B) only if a mutable-data consumer appears.

## F4 — Versioned static datasets

| Criterion | Status Quo (bundled import, no version surfaced) | F4-A: dataset module — bundled JSON or R2 object, hash+stamp, pin parameter | F4-B: layered bundled-default + R2 override + per-request ETag revalidation |
|---|---|---|---|
| Cold-start latency | zero | zero (bundled) / one R2 GET per isolate (remote; fetched once into global scope, reused across requests on that isolate) | one R2 conditional GET per request |
| Freshness | frozen at deploy | frozen at deploy (or R2 object swap, picked up by new isolates) | live revalidation |
| Cost | 0 | 0 bundled; R2 reads scale with isolate churn, not per request | R2 class-B ops on every request |
| Drift detection (corpus: dataset replacement identifiable) | none | sha256 `dataset_version` computed at publish, carried in dataset manifest; echoed in every provenance | version + ETag |
| Version pinning | n/a | `getDataset(version?)` — callers may pin; mismatch ⇒ `STALE_DATASET` error | n/a |
| Statelessness | yes | yes (global-scope cache is read-only, no session state) | yes but per-request I/O |

| | SQ | F4-A | F4-B |
|---|---|---|---|
| Assessment | Red | Green | Yellow |
| Justification | versions invisible | pin + publish-time hash, no per-request I/O | freshness we don't need yet, per-request cost |

### Decision
**Selected:** F4-A — one dataset abstraction covering bundled-JSON and R2-object sources, publish-time hashed, version-stamped on every response, pinnable per call. Layered revalidation (F4-B) deferred until a consumer needs post-deploy freshness.
**Hash semantics:** `dataset_version` is computed at publish/registration time and stored in the dataset manifest; the loader trusts the manifest, and the F6 conformance kit verifies hash ↔ served bytes in CI (not per request).
**Trade-offs accepted:** freshness = deploy cadence; corpus cost model (research note: $5/mo Workers base + usage) stays intact.

## F5 — Handler wrapper

| Criterion | Status Quo (each server wires createMcpHandler by hand) | F5-A: thin `defineMcp({tools})` registry wiring F0–F4 conventions | F5-B: config-driven server generator (manifest ⇒ server) |
|---|---|---|---|
| Distance from official API | none | thin — delegates to `createMcpHandler` underneath | opaque layer over the API |
| Protocol-change resilience | manual per server | one dependency bump | one dependency bump, plus generator churn |
| Corpus anti-framework verdict ("no framework until experiments demonstrate a need") | n/a | compatible — no generation, no magic | violates — premature framework |
| Escape hatch | n/a | raw handler still reachable | fighting the generator |

| | SQ | F5-A | F5-B |
|---|---|---|---|
| Assessment | Yellow | Green | Red |
| Justification | works, repetitive | thin seam over official API | generator = the framework the corpus warns against |

### Decision
**Selected:** F5-A — `defineMcp` is the only opinionated seam; everything below stays the official SDK.
**Trade-offs accepted:** wrapper API is contract surface; keep it < 200 source LOC (excluding tests and type declarations) until ≥2 real servers shape it.

## F6 — Conformance kit

| Criterion | Status Quo (hand-written tests per server) | F6-A: exported vitest helpers — `runConformance(server)` in-process matrix | F6-B: CLI runner against deployed Worker URL |
|---|---|---|---|
| TDD fit (consumer RED tests before implementation) | none shared | native — same process as vitest | poor for RED, good for staging |
| Catches deployment-only regressions (CF runtime quirks) | no | no | yes |
| CI cost | duplicated suites run in every CI anyway | ms, in-process | requires deployed env + secrets |
| Maintenance | duplicated everywhere | one matrix | one matrix + network layer |

| | SQ | F6-A | F6-B |
|---|---|---|---|
| Assessment | Red | Green | Yellow |
| Justification | drift + gaps per server | RED-testable, cheap, shared | real-runtime coverage, needs a deploy target |

### Decision
**Selected:** F6-A now — the corpus adversarial matrix (list tools, unknown id, invalid input, missing-source ⇒ not verified, dataset replacement, concurrent reads, replay, reconnect, **envelope-invalid ⇒ protocol fallback**, hash ↔ bytes in CI) as pure functions over a server handle; F6-B's CLI adapter deferred until the second deployed server exists (≥2-consumers rule).
**Trade-offs accepted:** Worker-runtime-specific failures untested locally until F6-B exists.

## Summary

| Feature | Decision | One-line contract | Deferred (re-entry trigger) |
|---|---|---|---|
| F0 envelope | one schema, four views | success/domain-error shapes, provenance per page + item echo | mutation/consent view (first mutating consumer) |
| F1 envelope | schema-first (Zod) | provenance validated per result, `outputSchema` emitted, `ENVELOPE_INVALID` protocol fallback | — |
| F2 errors | shared taxonomy | domain errors in envelope, `NOT_FOUND` ≠ `INVALID_INPUT` | consent codes (with F0 mutation view) |
| F3 pagination | offset/limit + meta | hard cap, `hasMore`, deterministic per version, clamp + empty behavior | cursors (first mutable-data consumer) |
| F4 datasets | bundled-JSON / R2 module | publish-time sha256, `getDataset(version?)` pin, manifest-carried | ETag revalidation (post-deploy freshness need) |
| F5 handler | thin `defineMcp` | delegates to official `createMcpHandler`, <200 source LOC | generator (never, unless corpus verdict reverses) |
| F6 conformance | vitest matrix | corpus adversarial suite + envelope-invalid + hash checks as shared pure functions | CLI runner (second deployed server) |
