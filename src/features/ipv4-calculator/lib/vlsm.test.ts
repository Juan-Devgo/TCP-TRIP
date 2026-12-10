import { describe, expect, test } from "bun:test";

import { Ipv4Error } from "@/features/ipv4-calculator/lib/ipv4";
import { allocateVlsm } from "@/features/ipv4-calculator/lib/vlsm";

function errorOf(run: () => unknown): Ipv4Error {
  try {
    run();
  } catch (error) {
    if (error instanceof Ipv4Error) return error;
    throw error;
  }
  throw new Error("expected an Ipv4Error");
}

const zero = { useSubnetZero: true };

/** `network/prefix` of each allocation, in address order. */
function layout(result: ReturnType<typeof allocateVlsm>): string[] {
  return result.allocations.map(
    (a) => `${a.name} ${a.subnet.networkAddress}/${a.subnet.prefix}`,
  );
}

describe("allocation with subnet zero", () => {
  // Typed out of order on purpose: the method sorts them itself.
  const result = allocateVlsm(
    "192.168.1.77",
    24,
    [
      { name: "D", hosts: 10 },
      { name: "A", hosts: 100 },
      { name: "E", hosts: 2 },
      { name: "C", hosts: 25 },
      { name: "B", hosts: 50 },
    ],
    zero,
  );

  test("largest first, each block aligned right after the previous one", () => {
    expect(layout(result)).toEqual([
      "A 192.168.1.0/25",
      "B 192.168.1.128/26",
      "C 192.168.1.192/27",
      "D 192.168.1.224/28",
      "E 192.168.1.240/30",
    ]);
  });

  test("keeps where each requirement was typed", () => {
    expect(result.allocations.map((a) => a.inputIndex)).toEqual([1, 4, 3, 0, 2]);
  });

  test("reports what the rounding wastes", () => {
    const [a] = result.allocations;
    expect(a?.blockSize).toBe(128);
    expect(a?.hostsAvailable).toBe(126);
    expect(a?.wastedHosts).toBe(26);
    expect(a?.subnet.broadcastAddress).toBe("192.168.1.127");
  });

  test("lists the space left as aligned blocks", () => {
    expect(result.free).toEqual([
      {
        networkAddress: "192.168.1.244",
        broadcastAddress: "192.168.1.247",
        prefix: 30,
        offset: 244,
        size: 4,
      },
      {
        networkAddress: "192.168.1.248",
        broadcastAddress: "192.168.1.255",
        prefix: 29,
        offset: 248,
        size: 8,
      },
    ]);
  });

  test("totals the network, not the address typed", () => {
    expect(result.network.networkAddress).toBe("192.168.1.0");
    expect(result.totalAddresses).toBe(256);
    expect(result.usedAddresses).toBe(244);
    expect(result.requestedHosts).toBe(187);
    expect(result.availableHosts).toBe(126 + 62 + 30 + 14 + 2);
    expect(result.allocations.map((a) => a.offset)).toEqual([0, 128, 192, 224, 240]);
  });

  test("ties keep the order they were typed in", () => {
    const tied = allocateVlsm(
      "10.0.0.0",
      24,
      [
        { name: "X", hosts: 20 },
        { name: "Y", hosts: 20 },
      ],
      zero,
    );
    expect(layout(tied)).toEqual(["X 10.0.0.0/27", "Y 10.0.0.32/27"]);
  });
});

describe("allocation under the classic rule", () => {
  test("no block starts at the network address", () => {
    const result = allocateVlsm("192.168.1.0", 24, [
      { name: "A", hosts: 50 },
      { name: "B", hosts: 50 },
      { name: "C", hosts: 10 },
    ]);
    expect(layout(result)).toEqual([
      // Smaller blocks may still sit inside subnet zero's span, just not at its start.
      "C 192.168.1.16/28",
      "A 192.168.1.64/26",
      "B 192.168.1.128/26",
    ]);
    expect(result.free.map((f) => `${f.networkAddress}/${f.prefix}`)).toEqual([
      "192.168.1.0/28",
      "192.168.1.32/27",
      "192.168.1.192/26",
    ]);
  });

  test("no block ends at the broadcast address", () => {
    const requirements = [
      { name: "A", hosts: 60 },
      { name: "B", hosts: 60 },
      { name: "C", hosts: 60 },
    ];
    const error = errorOf(() => allocateVlsm("192.168.1.0", 24, requirements));
    expect(error.code).toBe("vlsmNoSpace");
    expect(error.params).toMatchObject({ name: "C", hosts: 60 });

    expect(layout(allocateVlsm("192.168.1.0", 24, requirements, zero))).toEqual([
      "A 192.168.1.0/26",
      "B 192.168.1.64/26",
      "C 192.168.1.128/26",
    ]);
  });

  test("half the network is too large: one half is each reserved subnet", () => {
    const error = errorOf(() =>
      allocateVlsm("192.168.1.0", 24, [{ name: "A", hosts: 100 }]),
    );
    expect(error.code).toBe("vlsmHostsTooLarge");
    expect(error.params).toEqual({ name: "A", hosts: 100, max: 62 });
  });
});

describe("rejections", () => {
  test("a requirement bigger than the whole network", () => {
    const error = errorOf(() =>
      allocateVlsm("192.168.1.0", 24, [{ name: "A", hosts: 300 }], zero),
    );
    expect(error.code).toBe("vlsmHostsTooLarge");
    expect(error.params).toEqual({ name: "A", hosts: 300, max: 254 });
  });

  test("requirements that fit alone but not together", () => {
    const error = errorOf(() =>
      allocateVlsm(
        "192.168.1.0",
        24,
        [
          { name: "A", hosts: 200 },
          { name: "B", hosts: 100 },
        ],
        zero,
      ),
    );
    expect(error.code).toBe("vlsmNoSpace");
    expect(error.params).toEqual({ name: "B", hosts: 100, free: 0 });
  });

  test("an empty list and a host count that is not a positive integer", () => {
    expect(errorOf(() => allocateVlsm("10.0.0.0", 8, [])).code).toBe("vlsmEmpty");
    const error = errorOf(() =>
      allocateVlsm("10.0.0.0", 8, [{ name: "A", hosts: 0 }]),
    );
    expect(error.code).toBe("invalidHostCount");
    expect(error.params).toEqual({ name: "A" });
  });

  test("an invalid address or prefix", () => {
    const requirements = [{ name: "A", hosts: 2 }];
    expect(errorOf(() => allocateVlsm("10.0.0", 8, requirements)).code).toBe("invalidIp");
    expect(errorOf(() => allocateVlsm("10.0.0.0", 33, requirements)).code).toBe(
      "invalidMask",
    );
  });

  test("a network too small for any block", () => {
    const error = errorOf(() =>
      allocateVlsm("10.0.0.0", 31, [{ name: "A", hosts: 1 }], zero),
    );
    expect(error.code).toBe("vlsmHostsTooLarge");
    expect(error.params).toMatchObject({ max: 0 });
  });
});
