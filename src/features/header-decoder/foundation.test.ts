import { test } from "bun:test";

import { HEADER_DECODER_FOUNDATION } from "@/features/header-decoder/foundation";
import { expectFoundationComplete } from "@/lib/foundations/testing";

test("the theoretical foundation is complete in both languages", () => {
  expectFoundationComplete(HEADER_DECODER_FOUNDATION);
});
