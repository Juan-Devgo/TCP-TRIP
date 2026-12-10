import { test } from "bun:test";

import { BASE64_FOUNDATION } from "@/features/base64-converter/foundation";
import { expectFoundationComplete } from "@/lib/foundations/testing";

test("the theoretical foundation is complete in both languages", () => {
  expectFoundationComplete(BASE64_FOUNDATION);
});
