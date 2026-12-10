import { test } from "bun:test";

import { ASCII_FOUNDATION } from "@/features/ascii-converter/foundation";
import { expectFoundationComplete } from "@/lib/foundations/testing";

test("the theoretical foundation is complete in both languages", () => {
  expectFoundationComplete(ASCII_FOUNDATION);
});
