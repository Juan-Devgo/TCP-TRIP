import { test } from "bun:test";

import { PROTOCOL_BUILDER_FOUNDATION } from "@/features/protocol-builder/foundation";
import { expectFoundationComplete } from "@/lib/foundations/testing";

test("the theoretical foundation is complete in both languages", () => {
  expectFoundationComplete(PROTOCOL_BUILDER_FOUNDATION);
});
