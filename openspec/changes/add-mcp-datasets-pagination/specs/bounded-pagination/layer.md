---
id: bounded.pagination.layer
kind: intent
statement: "WHEN a list tool pages, THE response SHALL bound the page and report total, offset, and hasMore."
---

## Constraints

| id | kind | expr | traces_to |
|----|------|------|-----------|
| cap_enforced | invariant | `page_size <= cap` | [[bounded.pagination.layer]] |
| clamp_total | invariant | `offset > total implies offset_echo == total and page empty` | [[bounded.pagination.layer]] |
| invalid_offset | effect | `bounded.pagination.layer.invalid_offset(offset)` | [[bounded.pagination.layer]] |

## Model

### States

- `paging`
- `paged`
- `shape_failed` (emits: `[[bounded.pagination.layer.invalid_offset]]`)

### Transitions

| id | from | to | guard |
|----|------|----|-------|
| page_ok | paging | paged | [[bounded.pagination.layer.cap_enforced]] |
| page_clamp | paging | paged | [[bounded.pagination.layer.clamp_total]] |
| page_bad | paging | shape_failed | [[bounded.pagination.layer.cap_enforced]] [[bounded.pagination.layer.clamp_total]] |

## Properties

| id | kind | derives_from | generator | predicate |
|----|------|--------------|-----------|-----------|
| p_cap | unit | [[bounded.pagination.layer.cap_enforced]] | `todo()` | `oversized limit caps with exact hasMore` |
| p_clamp | unit | [[bounded.pagination.layer.clamp_total]] | `todo()` | `past-end offsets clamp and echo total` |
| p_bad | unit | [[bounded.pagination.layer.invalid_offset]] | `todo()` | `negative or non-integer offset yields INVALID_INPUT` |

