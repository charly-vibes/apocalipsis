# Project status brief

## Purpose / current state

Shared TypeScript building blocks for stateless, statically-deployable MCP servers on Cloudflare Workers — the genesis analogue for MCPs: envelope+provenance, error taxonomy, versioned datasets, bounded pagination, thin defineMcp wrapper, conformance kit.

## Focus

- apocalipsis-2gw — Apply add-stateless-mcp-envelope (F0-F2): unified envelope, provenance, error taxonomy (status: open; priority: 1; age: 0d; reason: Chain head: apply add-stateless-mcp-envelope (F0-F2) — every other apply ticket depends on it; its vitest suite becomes the chain's pass-to-pass baseline.; confirmed: 2026-12-29)

## In flight

- apocalipsis-2gw — Apply add-stateless-mcp-envelope (F0-F2): unified envelope, provenance, error taxonomy (status: open; priority: 1; age: 0d)
- apocalipsis-55f — Apply add-mcp-conformance-kit (F6): corpus adversarial matrix as shared vitest helpers (status: open; priority: 1; age: 0d; blocked by: apocalipsis-qyq)
- apocalipsis-6a5 — Apply add-mcp-datasets-pagination (F3-F4): versioned datasets, bounded pagination (status: open; priority: 1; age: 0d; blocked by: apocalipsis-2gw)
- apocalipsis-dfs — Fix ddl shims PATH: ~/.ddl/shims missing from shell PATH — podras/kaya invisible (status: open; priority: 1; age: 0d)
- apocalipsis-qyq — Apply add-define-mcp-wrapper (F5): thin defineMcp on official SDK (status: open; priority: 1; age: 0d; blocked by: apocalipsis-2gw, apocalipsis-6a5)

## Blocked / waiting

- apocalipsis-55f — Apply add-mcp-conformance-kit (F6): corpus adversarial matrix as shared vitest helpers (status: open; priority: 1; age: 0d; blocked by: apocalipsis-qyq)
- apocalipsis-6a5 — Apply add-mcp-datasets-pagination (F3-F4): versioned datasets, bounded pagination (status: open; priority: 1; age: 0d; blocked by: apocalipsis-2gw)
- apocalipsis-qyq — Apply add-define-mcp-wrapper (F5): thin defineMcp on official SDK (status: open; priority: 1; age: 0d; blocked by: apocalipsis-2gw, apocalipsis-6a5)

## Next / ready

- apocalipsis-dfs — Fix ddl shims PATH: ~/.ddl/shims missing from shell PATH — podras/kaya invisible (status: open; priority: 1; age: 0d)

## Parked

- apocalipsis-6md — Upstream ddl doctor false-fail on .ddl/config.toml — cosmetic, gate unaffected; resurface when filing the upstream report. (parked: 2026-12-29; confirmed: 2026-12-29; resurface: event:upstream-report-filed)
- apocalipsis-udb — Upstream ddl bug (install stamps no lock) — fix already landed locally via tools.toml pin + sync; resurface when filing the upstream report. (parked: 2026-12-29; confirmed: 2026-12-29; resurface: event:upstream-report-filed)

### Needs re-triage

none

## Recent

- 79374dd4894f844fe6694814539e4c97abf84743 podras brief + curation; openspec changes link tracker ids (apocalipsis-2gw, apocalipsis-6a5, apocalipsis-qyq, apocalipsis-55f) (2026-12-29T23:43:42Z)
- 2b689d4ffa780ff89e1cd43d11de38d23d94a991 Apply issue-review fixes: metadata sweep on all tickets (2026-12-29T21:32:19Z)
- 0fc76cb57d6f0389fb9b99e60325125c24b47966 Record tracer-bullet issue review (passes 0-5): verdict NEEDS_UPDATES (2026-12-29T21:00:52Z)
- 21781888dacc5e7e9aebe1934447f14d75077590 Close umbrella 211 (planning complete, absorbed by apply chain) — unblocks apocalipsis-2gw (2026-12-29T20:57:09Z)
- 121403ba4336b5b75d2f774fe8f275d325506722 Create 4 apply tickets chained in apply order; 211 becomes umbrella (2026-12-29T20:56:46Z)
(13 more omitted)

## Health + confidence

Health: **amber** — basis: human — owner: charly — reason: human green downgraded by signals: orphan_commits: 14 commits in the 14-day window link no tracker id or open work-item path: 0fc76cb57d6f0389fb9b99e60325125c24b47966 (Record tracer-bullet issue review (passes 0-5): verdict NEEDS_UPDATES); 121403ba4336b5b75d2f774fe8f275d325506722 (Create 4 apply tickets chained in apply order; 211 becomes umbrella); 1955cbfb02d57217c7831c88a5d8f845db11b515 (Bootstrap apocalipsis with ddl: fleet wiring, gates, research + design capture); 1c545545fadd8578723f747d11ed464ecbed1f10 (Rule of 5 review (TypeSafe-verified) of 4 change proposals: verdict pass); 2b689d4ffa780ff89e1cd43d11de38d23d94a991 (Apply issue-review fixes: metadata sweep on all tickets); 2cb6a493cb21c7841568078f53d9c0179faa7ce2 (Rule of 5 review (TypeSafe-verified) of design matrix: verdict needs-work); 428a74ed0fd51ef5ec08389adbbfe5e4e0ac2102 (Add 4 OpenSpec change proposals: envelope, datasets+pagination, wrapper, conformance); 4f02b6418afcbe54e3c771bc9e127dc3961bcbe5 (Add specodelic dual-format layers to all 4 changes — spk compliant); 5d14e52126b4e60e556cad68887610d64add9fab (Lock ah (espectacular) in tool env — same shim-vs-lock drift as specodelic); 767a2dcc6bef79b894f01cea40e50306a28ba2ea (Add design matrix for main features (wai): envelope, errors, pagination, datasets, handler, conformance); 7fdfe09e34eee46fe332ab0c8829f7b43d52984c (Fix Rule-of-5 findings in design matrix: F0 unified envelope, F4 version pin, ENVELOPE_INVALID fallback); 8de565b7e1c06bb7a1be89b559d4c834f8e7e119 (Fix all Rule-of-5 findings in the 4 change proposals); 8e14fb7bed1f49a00f6f2b4f7841b8c3c13ab16c (bd init: initialize beads issue tracking); fa6253f45e2e114df4ea97751fe9874e6a4b5170 (Initial commit); spec_change_without_bead: openspec changes link no tracker id: `add-define-mcp-wrapper` changed 0 days ago, `add-mcp-conformance-kit` changed 0 days ago, `add-mcp-datasets-pagination` changed 0 days ago, `add-stateless-mcp-envelope` changed 0 days ago
- signal: orphan commits — 14 commits in the 14-day window link no tracker id or open work-item path: 0fc76cb57d6f0389fb9b99e60325125c24b47966 (Record tracer-bullet issue review (passes 0-5): verdict NEEDS_UPDATES); 121403ba4336b5b75d2f774fe8f275d325506722 (Create 4 apply tickets chained in apply order; 211 becomes umbrella); 1955cbfb02d57217c7831c88a5d8f845db11b515 (Bootstrap apocalipsis with ddl: fleet wiring, gates, research + design capture); 1c545545fadd8578723f747d11ed464ecbed1f10 (Rule of 5 review (TypeSafe-verified) of 4 change proposals: verdict pass); 2b689d4ffa780ff89e1cd43d11de38d23d94a991 (Apply issue-review fixes: metadata sweep on all tickets); 2cb6a493cb21c7841568078f53d9c0179faa7ce2 (Rule of 5 review (TypeSafe-verified) of design matrix: verdict needs-work); 428a74ed0fd51ef5ec08389adbbfe5e4e0ac2102 (Add 4 OpenSpec change proposals: envelope, datasets+pagination, wrapper, conformance); 4f02b6418afcbe54e3c771bc9e127dc3961bcbe5 (Add specodelic dual-format layers to all 4 changes — spk compliant); 5d14e52126b4e60e556cad68887610d64add9fab (Lock ah (espectacular) in tool env — same shim-vs-lock drift as specodelic); 767a2dcc6bef79b894f01cea40e50306a28ba2ea (Add design matrix for main features (wai): envelope, errors, pagination, datasets, handler, conformance); 7fdfe09e34eee46fe332ab0c8829f7b43d52984c (Fix Rule-of-5 findings in design matrix: F0 unified envelope, F4 version pin, ENVELOPE_INVALID fallback); 8de565b7e1c06bb7a1be89b559d4c834f8e7e119 (Fix all Rule-of-5 findings in the 4 change proposals); 8e14fb7bed1f49a00f6f2b4f7841b8c3c13ab16c (bd init: initialize beads issue tracking); fa6253f45e2e114df4ea97751fe9874e6a4b5170 (Initial commit)
- signal: spec change without bead — openspec changes link no tracker id: `add-define-mcp-wrapper` changed 0 days ago, `add-mcp-conformance-kit` changed 0 days ago, `add-mcp-datasets-pagination` changed 0 days ago, `add-stateless-mcp-envelope` changed 0 days ago

## Sources & freshness

| source | status | observed_at | staleness | detail |
| --- | --- | --- | --- | --- |
| beads | present | 2026-12-29T21:32:12Z | fresh | none |
| git | present | 2026-12-29T23:43:42Z | fresh | none |
| openspec | present | 2026-12-29T23:43:42Z | fresh | none |
| whisper | missing | none | unknown | none |
| curation | present | 2026-12-29T23:42:23Z | fresh | none |

Curation: updated_at 2026-12-29T23:42:23Z; confirmed_at 2026-12-29T00:00:00Z.

Freshness: generated_at 2026-12-29T23:44:13Z; per-source observed_at and staleness are listed above.
