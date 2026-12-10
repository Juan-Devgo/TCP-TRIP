import { test } from "bun:test";

import { CHECKSUM_FOUNDATION } from "@/features/ipv4-checksum/foundation";
import { expectFoundationComplete } from "@/lib/foundations/testing";

test("the theoretical foundation is complete in both languages", () => {
  expectFoundationComplete(CHECKSUM_FOUNDATION);
});
