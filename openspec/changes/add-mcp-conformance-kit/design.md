# Design — add-mcp-conformance-kit

## Context

Consumes the contracts of the three prior changes; is itself consumed by every portfolio server's test suite. Direction-of-record: F6 — in-process matrix now, CLI/network runner deferred until the second deployed server (≥2-consumers rule). A "server handle" is the minimal interface the matrix needs: list tools, invoke a tool with given input, read envelope responses.

## Goals / Non-Goals

**Goals:**
- Full corpus matrix as pure functions over a server handle
- Named-case failure reports (which matrix case broke, with evidence)
- Vitest adapter + hash↔bytes CI helper

**Non-Goals:**
- Network runner, deploy targets, auth flows, mutation safety (see proposal)

## Decisions

- **Matrix cases are individually exported pure functions** (`caseReplay(handle)`, `caseUnknownId(handle)`, …) composed by `runConformance` — consumers can run subsets; the composed set is the canonical corpus order.
- **Handle interface, not SDK type**: the matrix types against a minimal structural handle, so Workers-defined servers, official-handler servers, and test doubles all conform — keeps `features/conformance` SDK-free like the rest.
- **Failures are named-case reports**, not first-error throws: a full run reports every violated case (agents/CI see the complete gap in one RED run).
- **Hash↔bytes helper is pull-based** (`verifyDatasetIntegrity(datasetSource)`), invoked from consumer CI, never from request paths.
- **The kit dogfoods itself**: its own suite runs the matrix against reference handle implementations from the other changes — the same fixtures `tasks` in this change ship as examples.

## Risks / Trade-offs

- Handle interface may need widening when the first real server lands — mitigation: cases take the narrowest handle slice they need; widening is additive.
- Byte-identical replay can false-fail on legitimately timestamped content — mitigation: replay case pins dataset version and compares envelope result+meta only (provenance echo fields compared, not wall-clock `retrieved_at`).

## Open Questions

None.

## Testing methodology (hamel.dev)

Testing-methodology reference for the matrix itself — Hamel Husain's evals/error-analysis writing (hamel.dev), the same source the portfolio's MCP-quality criteria came from (corpus 6ae945f9):

- **Deterministic over LLM-as-judge**: every matrix case is a pure assertion — no model-judged checks; a deterministic conformance kit beats a judge on cost, determinism and replay.
- **Error-analysis-driven case growth**: new matrix cases are added from *observed* failure samples (a server failed a way the matrix missed ⇒ new named case), never from speculative enumeration.
- **Versioned eval corpus**: the matrix is versioned with the library; a conformance result names the matrix version, so green/ red is reproducible across time.

## Property-based engine: Hegel (@hegeldev/hegel)

Property predicates from the specodelic layers (the `Properties` tables'
`generator`/`predicate` cells) run as **Hegel properties** under vitest:
`hegel.test((tc) => ...)` with `tc.draw(gs...)` generators, native shrink +
replay on failure (engine verified on Node 26 / linux-amd64 by the repo's
hegel smoke test). Hegel complements the hamel.dev methodology section above:
hamel governs *which* cases exist; Hegel executes the invariant-shaped ones as
generated properties instead of hand-written examples. Matrix cases stay
deterministic assertions; Hegel covers the invariant predicates (cap, clamp,
provenance completeness, shape exclusivity) over generated envelopes/pages.
