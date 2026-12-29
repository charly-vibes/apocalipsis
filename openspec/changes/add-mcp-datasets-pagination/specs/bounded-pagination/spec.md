# Spec Delta — bounded-pagination

## Purpose

Deterministic offset/limit paging with hard caps so list responses protect agent context and replay identically for the same dataset version.

## ADDED Requirements

### Requirement: List results page by offset/limit with a hard cap

List-shaped tools MUST accept `offset`/`limit`, MUST enforce a default hard cap on `limit` when the caller asks for more, and MUST report `{total, offset, hasMore}` in envelope meta.

#### Scenario: Oversized limit is capped, not errored
- **WHEN** a caller requests `limit` above the configured hard cap
- **THEN** the page returns at most the cap, with `hasMore` computed against the true `total`

#### Scenario: hasMore is exact
- **WHEN** a page ends exactly at `total`
- **THEN** `hasMore` is `false`; otherwise `true`

### Requirement: Edge behavior is defined and total

Paging MUST define empty datasets and out-of-range offsets: `total: 0` ⇒ empty result with `hasMore:false`; `offset > total` MUST clamp to `total`; `offset` beyond bounds MUST NOT error.

#### Scenario: Empty dataset
- **WHEN** the underlying dataset version has zero records
- **THEN** the page is empty with `{total: 0, offset: 0, hasMore: false}`

#### Scenario: Offset past the end clamps
- **WHEN** `offset` exceeds `total`
- **THEN** the page is empty, `offset` echoes the clamped value (`total`), and `hasMore` is `false`

#### Scenario: Malformed offset is INVALID_INPUT, distinct from range clamp
- **WHEN** `offset` is negative or non-integer
- **THEN** the tool returns an `INVALID_INPUT` domain error — range clamping never applies to malformed shapes

#### Scenario: Zero limit is INVALID_INPUT
- **WHEN** `limit` is `0`
- **THEN** the tool returns an `INVALID_INPUT` domain error — a page must contain at most `cap` and at least one item if any exist

### Requirement: Pages are deterministic per dataset version

For identical input parameters against the same dataset version, paging MUST produce identical results (same items, same order, same meta).

#### Scenario: Replay determinism
- **WHEN** the same page request runs twice against the same dataset version
- **THEN** both responses are identical, including item `dataset_version` echoes

#### Scenario: No silent truncation
- **WHEN** a response is bounded (by cap or dataset end)
- **THEN** the consumer can detect it from meta alone — no page ever ends without `hasMore` being authoritative

### Requirement: Not-now boundary

Paging MUST NOT introduce cursor tokens or any ordering contract beyond stable dataset order.

#### Scenario: No cursor parameters
- **WHEN** the pagination interface is enumerated
- **THEN** it exposes offset/limit only — no cursor token, no sort contract
