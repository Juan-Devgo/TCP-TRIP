import { test } from "bun:test";

import { HEADER_ENCODER_FOUNDATION } from "@/features/header-encoder/foundation";
import { expectFoundationComplete } from "@/lib/foundations/testing";

test("the theoretical foundation is complete in both languages", () => {
  expectFoundationComplete(HEADER_ENCODER_FOUNDATION);
});
