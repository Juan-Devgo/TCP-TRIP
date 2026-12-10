/**
 * Fixed-length subnetting (FLSM) worked backwards: the calculator already
 * splits a network once it knows how many bits to add, and this module finds
 * those bits from what the student is actually given — "I need N subnets" or
 * "each subnet needs H hosts".
 *
 * Pure and framework-free, like `ipv4.ts`: the component owns the copy.
 */

import { Ipv4Error, isValidMask, type SubnetOptions } from "./ipv4";

/** What the student starts from to get the added bits. */
export const FIXED_METHODS = ["bits", "subnets", "hosts"] as const;
export type FixedMethod = (typeof FIXED_METHODS)[number];

/** How the added bits were worked out, so the UI can show the inequality it solved. */
export type FlsmDerivation = {
  /** Bits added to the mask. */
  bits: number;
  /** Network bits in use after the split: `mask + bits`. */
  prefix: number;
  /** `2 ** bits`: every subnet the split makes. */
  subnets: number;
  /** Subnets left once subnet zero and the all-ones subnet are set aside (or all of them). */
  usableSubnets: number;
  /** Bits left for hosts: `32 - prefix`. */
  hostBits: number;
  /** Assignable addresses in each subnet: `2 ** hostBits - 2`. */
  hostsPerSubnet: number;
};

/**
 * Fewest host bits whose block holds `hosts` assignable addresses plus the
 * network and the broadcast: the smallest `h` with `2 ** h - 2 >= hosts`.
 * Never below 2, the smallest block with an assignable address.
 */
export function hostBitsFor(hosts: number): number {
  let bits = 2;
  while (bits < 32 && 2 ** bits - 2 < hosts) bits++;
  return bits;
}

/** Assignable addresses in one `/prefix` block. */
export function hostsPerSubnet(prefix: number): number {
  return Math.max(0, 2 ** (32 - prefix) - 2);
}

/** Subnets a split by `bits` leaves usable. */
export function usableSubnetCount(
  bits: number,
  { useSubnetZero = false }: SubnetOptions = {},
): number {
  const subnets = 2 ** bits;
  return useSubnetZero ? subnets : Math.max(0, subnets - 2);
}

function derivation(mask: number, bits: number, options: SubnetOptions): FlsmDerivation {
  const prefix = mask + bits;
  return {
    bits,
    prefix,
    subnets: 2 ** bits,
    usableSubnets: usableSubnetCount(bits, options),
    hostBits: 32 - prefix,
    hostsPerSubnet: hostsPerSubnet(prefix),
  };
}

function assertMask(mask: number): void {
  if (!isValidMask(mask)) throw new Ipv4Error("invalidMask", String(mask));
}

function isPositiveInteger(value: number): boolean {
  return Number.isInteger(value) && value >= 1;
}

/**
 * The fewest bits to add to `/mask` so that at least `needed` subnets are
 * usable. Every subnet must keep at least two host bits: a split into /31s or
 * /32s makes the subnets but leaves nothing to assign in them, so it does not
 * count as meeting the requirement.
 *
 * @throws Ipv4Error `invalidMask` | `invalidSubnetCount` | `subnetsDoNotFit`
 *         (`detail` is the most usable subnets this mask can give)
 */
export function bitsForSubnets(
  mask: number,
  needed: number,
  options: SubnetOptions = {},
): FlsmDerivation {
  assertMask(mask);
  if (!isPositiveInteger(needed)) {
    throw new Ipv4Error("invalidSubnetCount", String(needed));
  }

  const maxBits = 32 - mask - 2;
  for (let bits = 1; bits <= maxBits; bits++) {
    if (usableSubnetCount(bits, options) >= needed) {
      return derivation(mask, bits, options);
    }
  }

  const max = maxBits >= 1 ? usableSubnetCount(maxBits, options) : 0;
  throw new Ipv4Error("subnetsDoNotFit", String(max), { needed, max });
}

/**
 * The most bits to add to `/mask` while every subnet still holds `needed`
 * hosts: as many subnets as the host requirement allows. The split must leave
 * at least one usable subnet, so the classic rule needs two bits (four
 * subnets, two usable) and subnet zero needs one.
 *
 * @throws Ipv4Error `invalidMask` | `invalidHostCount` | `hostsDoNotFit`
 *         (`detail` is the most hosts a subnet of this mask can hold)
 */
export function bitsForHosts(
  mask: number,
  needed: number,
  options: SubnetOptions = {},
): FlsmDerivation {
  assertMask(mask);
  if (!isPositiveInteger(needed)) {
    throw new Ipv4Error("invalidHostCount", String(needed));
  }

  const minBits = options.useSubnetZero ? 1 : 2;
  const bits = 32 - mask - hostBitsFor(needed);
  if (bits >= minBits) return derivation(mask, bits, options);

  const max = mask + minBits <= 32 ? hostsPerSubnet(mask + minBits) : 0;
  throw new Ipv4Error("hostsDoNotFit", String(max), { needed, max });
}
