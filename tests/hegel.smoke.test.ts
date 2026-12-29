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
