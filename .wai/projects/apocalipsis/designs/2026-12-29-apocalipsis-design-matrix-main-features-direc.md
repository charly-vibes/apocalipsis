# Apocalipsis design matrix — main features (Direction, Phase 4)

Status: draft · Input: research "Stateless MCP deployment on Cloudflare (corpus)",
design "Apocalipsis crate shape" · Consumers: stateless MCP servers on Cloudflare Workers

## Scope recap

### In scope
- Public, read-only, stateless MCPs deployed statically (Workers, `createMcpHandler`)
- Shared: envelope+provenance, errors, bounded responses, versioned datasets, handler wrapper, conformance kit

### Out of scope (non-goals)
- OAuth/customer-specific MCPs, stateful workflows, Durable Objects, Rust/Wasm kernels
- Status quo column below = what an MCP author does today with the raw MCP TS SDK, no apocalipsis

## F1 — Tool-result envelope + provenance contract

| Criterion | Status Quo (raw SDK) | A: typed helpers `ok()/withProvenance()` | B: schema-first envelope (Zod) |
|---|---|---|---|
| Provenance enforced at runtime | none — convention only | none — types compile away | every result validated; missing source ⇒ cannot claim verified |
| Uniformity across portfolio servers | each server reinvents | convention, no enforcement | enforced by shared schema |
| MCP structured-output compat (outputSchema) | hand-written JSON Schema | hand-written | emitted from the same Zod schema |
| Bundle cost | 0 | ~0 KB | ~0 marginal — zod already ships in MCP TS SDK |
| Corpus conformance test "missing source ⇒ cannot claim verified" | fails | unenforced | testable in one place |

### Criteria definitions
- **Provenance enforced at runtime**: corpus contract `{result, source, edition_date, retrieved_at, dataset_version, status}` validated per response
- **Bundle cost**: Worker script size pressure (128 MB memory, tight CPU ms; zod ~preinstalled via SDK dep)

### Assessment key
- Green: desirable · Yellow: acceptable with trade-offs · Red: problematic

| | SQ | A | B |
|---|---|---|---|
| Assessment | Red | Yellow | Green |

### Decision
**Selected:** B — schema-first envelope.
**Rationale:** the envelope's whole value is uniformity *with enforcement*; runtime validation is where "cannot claim verified" becomes a guarantee instead of a comment.
**Trade-offs accepted:** schema authoring cost per tool; zod lock-in (already an SDK transitive dep).

## F2 — Error mapping

| Criterion | Status Quo (throw / JSON-RPC codes) | A: ad-hoc error payloads per tool | B: shared taxonomy + mapping helpers |
|---|---|---|---|
| Agent comprehension (AIX) | JSON-RPC error rendering varies by client | inconsistent shapes confuse tool selection | one shape, one registry of codes |
| Explicit not-found | code -32602/-32601 overloads | per-server spelling | `NOT_FOUND` distinct from `INVALID_INPUT` |
| Domain vs transport separation | mixed — domain failures look like protocol faults | separated, unstandardized | separated + standardized (`SOURCE_UNAVAILABLE`, `STALE_DATASET`, …) |
| Mapping of common failures (fetch fail, timeout, schema invalid) | rewritten per server | copied per server | helpers: exception → code once |

### Criteria definitions
- **Agent comprehension**: does an agent see a stable, distinguishable error vocabulary across all portfolio MCPs

| | SQ | A | B |
|---|---|---|---|
| Assessment | Red | Yellow | Green |

### Decision
**Selected:** B — shared error taxonomy + exception→code mapping helpers; domain errors travel *inside* the envelope, transport faults stay protocol-level.
**Trade-offs accepted:** taxonomy governance (codes are API surface; renames are breaking).

## F3 — Bounded responses / pagination

| Criterion | Status Quo (truncate + text note) | A: offset/limit + envelope meta `{total, offset, hasMore}` | B: opaque cursors |
|---|---|---|---|
| Replay determinism (identical input+dataset ⇒ identical result) | truncated silently | deterministic within a dataset version | deterministic, but cursor semantics overkill for immutable data |
| Context protection (corpus: bounded responses) | partial — silent truncation misleads | explicit hasMore + hard cap | explicit |
| Fit for static/versioned datasets | poor | good — offsets stable per version | designed for mutable data (out of scope) |
| Client complexity | none | none (plain params) | clients must persist tokens |

| | SQ | A | B |
|---|---|---|---|
| Assessment | Red | Green | Yellow |

### Decision
**Selected:** A — offset/limit + default hard cap in envelope meta.
**Trade-offs accepted:** mid-flight dataset replacement could shift offsets — mitigated by F4 version pinning; revisit cursors only if a mutable-data consumer appears.

## F4 — Versioned static datasets

| Criterion | Status Quo (bundled import, no version surfaced) | A: dataset module — bundled JSON or R2 object, hash+stamp `{content, dataset_version, retrieved_at}` | B: layered bundled-default + R2 override + per-request ETag revalidation |
|---|---|---|---|
| Cold-start latency | zero | zero (bundled) / one R2 GET (remote) | one R2 conditional GET per request |
| Freshness | frozen at deploy | frozen at deploy (or R2 object swap) | live revalidation |
| Cost | 0 | 0 bundled; R2 ops per deploy only | R2 class-B ops on every request |
| Drift detection (corpus: dataset replacement identifiable) | none | sha256 version in every result | version + ETag |
| Statelessness | yes | yes (no session, no cache-mutation) | yes but per-request I/O |

| | SQ | A | B |
|---|---|---|---|
| Assessment | Red | Green | Yellow |

### Decision
**Selected:** A — one dataset abstraction covering bundled-JSON and R2-object sources, version-stamped on every response. Layered revalidation (B) deferred until a consumer needs post-deploy freshness.
**Trade-offs accepted:** freshness = deploy cadence; corpus cost model stays at ~$5/mo.

## F5 — Handler wrapper

| Criterion | Status Quo (each server wires createMcpHandler by hand) | A: thin `defineMcp({tools})` registry wiring F1–F4 conventions | B: config-driven server generator (manifest ⇒ server) |
|---|---|---|---|
| Distance from official API | none | thin — delegates to `createMcpHandler` underneath | opaque layer over the API |
| Protocol-change resilience | manual per server | one dependency bump | one dependency bump, plus generator churn |
| Corpus anti-framework verdict ("no framework until experiments demonstrate a need") | n/a | compatible — no generation, no magic | violates — premature framework |
| Escape hatch | n/a | raw handler still reachable | fighting the generator |

| | SQ | A | B |
|---|---|---|---|
| Assessment | Yellow | Green | Red |

### Decision
**Selected:** A — `defineMcp` is the only opinionated seam; everything below stays the official SDK.
**Trade-offs accepted:** wrapper API is contract surface; keep it < 200 LOC until ≥2 real servers shape it.

## F6 — Conformance kit

| Criterion | Status Quo (hand-written tests per server) | A: exported vitest helpers — `runConformance(server)` in-process matrix | B: CLI runner against deployed Worker URL |
|---|---|---|---|
| TDD fit (consumer RED tests before implementation) | none shared | native — same process as vitest | poor for RED, good for staging |
| Catches deployment-only regressions (CF runtime quirks) | no | no | yes |
| CI cost | n/a | ms, in-process | requires deployed env + secrets |
| Maintenance | duplicated everywhere | one matrix | one matrix + network layer |

| | SQ | A | B |
|---|---|---|---|
| Assessment | Red | Green | Yellow |

### Decision
**Selected:** A now — the corpus adversarial matrix (list tools, unknown id, invalid input, missing-source ⇒ not verified, dataset replacement, concurrent reads, replay, reconnect) as pure functions over a server handle; B's CLI adapter deferred until the second deployed server exists (≥2-consumers rule).
**Trade-offs accepted:** Worker-runtime-specific failures untested locally until B exists.

## Summary

| Feature | Decision | One-line contract |
|---|---|---|
| F1 envelope | schema-first (Zod) | provenance validated per result, `outputSchema` emitted |
| F2 errors | shared taxonomy | domain errors in envelope, `NOT_FOUND` ≠ `INVALID_INPUT` |
| F3 pagination | offset/limit + meta | hard cap, `hasMore`, deterministic per dataset version |
| F4 datasets | bundled-JSON / R2 module | sha256-stamped `{content, dataset_version, retrieved_at}` |
| F5 handler | thin `defineMcp` | delegates to official `createMcpHandler` |
| F6 conformance | vitest matrix | corpus adversarial suite as shared pure functions |

