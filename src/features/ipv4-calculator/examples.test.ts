import { describe, expect, test } from "bun:test";

import {
  FIXED_EXAMPLES,
  NETWORK_EXAMPLES,
  VARIABLE_EXAMPLES,
} from "@/features/ipv4-calculator/examples";
import { bitsForHosts, bitsForSubnets } from "@/features/ipv4-calculator/lib/flsm";
import { calculateIpv4 } from "@/features/ipv4-calculator/lib/ipv4";
import { allocateVlsm } from "@/features/ipv4-calculator/lib/vlsm";

// An example that throws would load an error, not an answer. Each one is
// checked under both rules because it loads whatever the switch says.
const RULES = [{ useSubnetZero: false }, { useSubnetZero: true }];

describe("every example computes", () => {
  test("network", () => {
    for (const { ip, mask } of NETWORK_EXAMPLES) {
      expect(() => calculateIpv4(ip, mask)).not.toThrow();
    }
  });

  test("fixed length", () => {
    for (const options of RULES) {
      for (const { ip, mask, method, value } of FIXED_EXAMPLES) {
        const bits =
          method === "bits"
            ? value
            : method === "subnets"
              ? bitsForSubnets(mask, value, options).bits
              : bitsForHosts(mask, value, options).bits;
        expect(calculateIpv4(ip, mask, bits, options).hasHosts).toBe(true);
      }
    }
  });

  test("variable length", () => {
    for (const options of RULES) {
      for (const { ip, mask, requirements } of VARIABLE_EXAMPLES) {
        expect(() => allocateVlsm(ip, mask, requirements, options)).not.toThrow();
      }
    }
  });
});
