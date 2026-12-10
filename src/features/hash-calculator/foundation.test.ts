import { test } from "bun:test";

import { HASH_FOUNDATION } from "@/features/hash-calculator/foundation";
import { expectFoundationComplete } from "@/lib/foundations/testing";

test("the theoretical foundation is complete in both languages", () => {
  expectFoundationComplete(HASH_FOUNDATION);
});
