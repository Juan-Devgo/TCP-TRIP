import { test } from "bun:test";

import { FRAGMENTATION_FOUNDATION } from "@/features/ipv4-fragmentation/foundation";
import { expectFoundationComplete } from "@/lib/foundations/testing";

test("the theoretical foundation is complete in both languages", () => {
  expectFoundationComplete(FRAGMENTATION_FOUNDATION);
});
