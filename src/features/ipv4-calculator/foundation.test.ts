import { test } from "bun:test";

import { IPV4_CALCULATOR_FOUNDATION } from "@/features/ipv4-calculator/foundation";
import { expectFoundationComplete } from "@/lib/foundations/testing";

test("the theoretical foundation is complete in both languages", () => {
  expectFoundationComplete(IPV4_CALCULATOR_FOUNDATION);
});
