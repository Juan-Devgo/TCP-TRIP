import { test } from "bun:test";

import { NUMBER_BASE_FOUNDATION } from "@/features/number-base-converter/foundation";
import { expectFoundationComplete } from "@/lib/foundations/testing";

test("the theoretical foundation is complete in both languages", () => {
  expectFoundationComplete(NUMBER_BASE_FOUNDATION);
});
