import { describe, expect, test } from "bun:test";

import {
  bitsForHosts,
  bitsForSubnets,
  hostBitsFor,
} from "@/features/ipv4-calculator/lib/flsm";
import { Ipv4Error } from "@/features/ipv4-calculator/lib/ipv4";

function errorOf(run: () => unknown): Ipv4Error {
  try {
    run();
  } catch (error) {
    if (error instanceof Ipv4Error) return error;
    throw error;
  }
  throw new Error("expected an Ipv4Error");
}

describe("host bits", () => {
  test("rounds hosts + network + broadcast up to a power of two", () => {
    expect(hostBitsFor(1)).toBe(2);
    expect(hostBitsFor(2)).toBe(2);
    expect(hostBitsFor(3)).toBe(3);
    expect(hostBitsFor(30)).toBe(5);
    expect(hostBitsFor(31)).toBe(6);
    expect(hostBitsFor(254)).toBe(8);
  });
});

describe("bits for a number of subnets", () => {
  test("the classic rule sets two subnets aside", () => {
    const derived = bitsForSubnets(24, 6);
    expect(derived.bits).toBe(3);
    expect(derived.prefix).toBe(27);
    expect(derived.subnets).toBe(8);
    expect(derived.usableSubnets).toBe(6);
    expect(derived.hostsPerSubnet).toBe(30);
    // 4 - 2 = 2 is not enough for 4 subnets.
    expect(bitsForSubnets(24, 4).bits).toBe(3);
  });

  test("with subnet zero every subnet counts", () => {
    expect(bitsForSubnets(24, 4, { useSubnetZero: true }).bits).toBe(2);
    expect(bitsForSubnets(24, 6, { useSubnetZero: true }).bits).toBe(3);
    expect(bitsForSubnets(24, 2, { useSubnetZero: true }).bits).toBe(1);
  });

  test("every subnet must keep two host bits", () => {
    const classic = errorOf(() => bitsForSubnets(24, 100));
    expect(classic.code).toBe("subnetsDoNotFit");
    // 6 bits at most on a /24: 64 subnets, 62 usable.
    expect(classic.detail).toBe("62");
    expect(classic.params).toEqual({ needed: 100, max: 62 });

    const zero = errorOf(() => bitsForSubnets(24, 100, { useSubnetZero: true }));
    expect(zero.detail).toBe("64");

    expect(errorOf(() => bitsForSubnets(31, 1)).detail).toBe("0");
  });

  test("rejects a count that is not a positive integer", () => {
    expect(errorOf(() => bitsForSubnets(24, 0)).code).toBe("invalidSubnetCount");
    expect(errorOf(() => bitsForSubnets(24, 1.5)).code).toBe("invalidSubnetCount");
    expect(errorOf(() => bitsForSubnets(33, 2)).code).toBe("invalidMask");
  });
});

describe("bits for a number of hosts", () => {
  test("adds as many bits as the hosts allow", () => {
    const derived = bitsForHosts(24, 30);
    expect(derived.bits).toBe(3);
    expect(derived.prefix).toBe(27);
    expect(derived.hostsPerSubnet).toBe(30);
    expect(bitsForHosts(24, 31).prefix).toBe(26);
  });

  test("the classic rule needs two bits to leave a usable subnet", () => {
    const classic = errorOf(() => bitsForHosts(24, 100));
    expect(classic.code).toBe("hostsDoNotFit");
    // A /26, the widest classic split of a /24, holds 62 hosts.
    expect(classic.detail).toBe("62");

    const zero = bitsForHosts(24, 100, { useSubnetZero: true });
    expect(zero.bits).toBe(1);
    expect(zero.prefix).toBe(25);
    expect(zero.usableSubnets).toBe(2);
  });

  test("a host count the whole network cannot split for", () => {
    const error = errorOf(() => bitsForHosts(24, 254, { useSubnetZero: true }));
    expect(error.code).toBe("hostsDoNotFit");
    expect(error.detail).toBe("126");
    expect(errorOf(() => bitsForHosts(31, 1)).detail).toBe("0");
  });

  test("rejects a count that is not a positive integer", () => {
    expect(errorOf(() => bitsForHosts(24, 0)).code).toBe("invalidHostCount");
    expect(errorOf(() => bitsForHosts(24, -3)).code).toBe("invalidHostCount");
  });
});
