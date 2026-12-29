// Purpose: toolchain smoke test — prove the hegel native engine runs under vitest.
// Responsibilities: one green property-based test using drawn generators and a
// deterministic invariant, exercising draw/shrink/report on this platform.
// Rationale: hegel is beta with a native FFI engine; verifying it before the
// apply chain claims it de-risks apocalipsis-2gw/55f property predicates.
import { test } from "vitest";
import * as hegel from "@hegeldev/hegel";
import * as gs from "@hegeldev/hegel/generators";

test("hegel engine: sorted output is ordered (property)", () =>
  hegel.test((tc) => {
    const vec = tc.draw(gs.arrays(gs.integers()));
    const sorted = [...vec].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i - 1]! > sorted[i]!) {
        throw new Error(`order violated at ${i}: ${sorted[i - 1]} > ${sorted[i]}`);
      }
    }
  }));
