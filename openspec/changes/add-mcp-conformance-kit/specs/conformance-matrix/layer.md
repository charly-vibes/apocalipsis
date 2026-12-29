---
id: conformance.matrix.layer
kind: intent
statement: "WHEN conformance runs, THE matrix SHALL judge each declared case and report violations by name."
---

## Constraints

| id | kind | expr | traces_to |
|----|------|------|-----------|
| matrix_total | invariant | `each declared case yields exactly one report row: covered or violated` | [[conformance.matrix.layer]] |
| replay_identical | invariant | `replay response == original response for the pinned dataset version` | [[conformance.matrix.layer]] |
| case_failed | effect | `conformance.matrix.layer.case_failed(case, evidence)` | [[conformance.matrix.layer]] |

## Model

### States

- `run_started`
- `clean`
- `cases_failed` (emits: `[[conformance.matrix.layer.case_failed]]`)

### Transitions

| id | from | to | guard |
|----|------|----|-------|
| run_clean | run_started | clean | [[conformance.matrix.layer.matrix_total]] |
| run_violated | run_started | cases_failed | [[conformance.matrix.layer.matrix_total]] |

## Properties

| id | kind | derives_from | generator | predicate |
|----|------|--------------|-----------|-----------|
| p_total | unit | [[conformance.matrix.layer.matrix_total]] | `todo()` | `report names each violated case with evidence, no first-error short-circuit` |
| p_replay | unit | [[conformance.matrix.layer.replay_identical]] | `todo()` | `replayed responses compare equal against the pinned version` |
| p_case | unit | [[conformance.matrix.layer.case_failed]] | `todo()` | `violated report rows carry case id and evidence` |

