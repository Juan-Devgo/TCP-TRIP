/**
 * Variable-length subnetting (VLSM): one network shared out among segments
 * that need different numbers of hosts, each getting the smallest block that
 * fits it instead of a fixed size for all.
 *
 * The method is the one taught by hand: sort the requirements from the most
 * hosts to the fewest, give each the smallest power-of-two block that holds
 * its hosts plus the network and the broadcast, and place it at the lowest
 * free address aligned to its size. Largest first is what keeps every block
 * aligned without leaving holes between them.
 *
 * Pure and framework-free, like `ipv4.ts`: the component owns the copy.
 */

import { hostBitsFor, hostsPerSubnet } from "./flsm";
import {
  calculateIpv4,
  formatIpv4,
  Ipv4Error,
  isValidMask,
  maskFromPrefix,
  parseIpv4,
  type Ipv4Result,
  type SubnetOptions,
} from "./ipv4";

/** One segment of the network, as the student lists it. */
export type VlsmRequirement = { name: string; hosts: number };

export type VlsmAllocation = {
  name: string;
  /** Position in the list as typed, so the UI can point back at the row. */
  inputIndex: number;
  hostsNeeded: number;
  /** The block it got, described like any other network. */
  subnet: Ipv4Result;
  /** Addresses from the start of the network to the start of the block. */
  offset: number;
  /** Addresses in the block, network and broadcast included. */
  blockSize: number;
  /** Assignable addresses in the block. */
  hostsAvailable: number;
  /** `hostsAvailable - hostsNeeded`: what the power-of-two rounding costs. */
  wastedHosts: number;
};

/** Address space nobody was given, as the largest aligned blocks it splits into. */
export type VlsmFreeBlock = {
  networkAddress: string;
  broadcastAddress: string;
  prefix: number;
  /** Addresses from the start of the network to the start of the block. */
  offset: number;
  size: number;
};

export type VlsmResult = {
  /** The network being shared out, read from the address the student typed. */
  network: Ipv4Result;
  /** In address order, which with largest-first is also size order. */
  allocations: VlsmAllocation[];
  /** In address order. */
  free: VlsmFreeBlock[];
  /** Addresses in the network: `2 ** (32 - prefix)`. */
  totalAddresses: number;
  /** Addresses inside some allocated block. */
  usedAddresses: number;
  /** Sum of the hosts the requirements asked for. */
  requestedHosts: number;
  /** Sum of the assignable addresses the blocks hold. */
  availableHosts: number;
};

/** A run of free addresses, `start` absolute, both ends aligned CIDR. */
type FreeBlock = { start: number; size: number };

/**
 * Shares `ip`/`prefix` out among `requirements`.
 *
 * Under the classic rule (RFC 950, section 2.1) no block may start at the
 * network address (subnet zero) or end at its broadcast (the all-ones subnet);
 * those addresses stay free. With `useSubnetZero` (RFC 1878) they are used.
 *
 * @throws Ipv4Error `invalidIp` | `invalidMask` | `vlsmEmpty` |
 *         `invalidHostCount` | `vlsmHostsTooLarge` | `vlsmNoSpace`
 */
export function allocateVlsm(
  ip: string,
  prefix: number,
  requirements: readonly VlsmRequirement[],
  options: SubnetOptions = {},
): VlsmResult {
  const address = parseIpv4(ip);
  if (!isValidMask(prefix)) throw new Ipv4Error("invalidMask", String(prefix));
  if (requirements.length === 0) throw new Ipv4Error("vlsmEmpty");

  for (const requirement of requirements) {
    if (!Number.isInteger(requirement.hosts) || requirement.hosts < 1) {
      throw new Ipv4Error("invalidHostCount", String(requirement.hosts), {
        name: requirement.name,
      });
    }
  }

  const useSubnetZero = options.useSubnetZero ?? false;
  const base = (address & maskFromPrefix(prefix)) >>> 0;
  const size = 2 ** (32 - prefix);
  const broadcast = base + size - 1;

  // Classically a block cannot be the whole network (it would be subnet zero)
  // nor half of it (one half is subnet zero, the other the all-ones subnet):
  // a quarter is the largest block with a legal position.
  const largestBlock = useSubnetZero ? size : size / 4;
  const isForbidden = (start: number, block: number) =>
    !useSubnetZero && (start === base || start + block - 1 === broadcast);

  // Largest first; ties keep the order the student typed.
  const ordered = requirements
    .map((requirement, inputIndex) => ({ ...requirement, inputIndex }))
    .sort((a, b) => b.hosts - a.hosts || a.inputIndex - b.inputIndex);

  let free: FreeBlock[] = [{ start: base, size }];
  const allocations: VlsmAllocation[] = [];

  for (const requirement of ordered) {
    const hostBits = hostBitsFor(requirement.hosts);
    const block = 2 ** hostBits;

    if (block > largestBlock) {
      const max = largestBlock >= 4 ? largestBlock - 2 : 0;
      throw new Ipv4Error("vlsmHostsTooLarge", requirement.name, {
        name: requirement.name,
        hosts: requirement.hosts,
        max,
      });
    }

    const placement = place(free, block, isForbidden);
    if (!placement) {
      throw new Ipv4Error("vlsmNoSpace", requirement.name, {
        name: requirement.name,
        hosts: requirement.hosts,
        free: free.reduce((total, run) => total + run.size, 0),
      });
    }
    free = placement.free;

    const blockPrefix = 32 - hostBits;
    const hostsAvailable = hostsPerSubnet(blockPrefix);
    allocations.push({
      name: requirement.name,
      inputIndex: requirement.inputIndex,
      hostsNeeded: requirement.hosts,
      subnet: calculateIpv4(formatIpv4(placement.start), blockPrefix),
      offset: placement.start - base,
      blockSize: block,
      hostsAvailable,
      wastedHosts: hostsAvailable - requirement.hosts,
    });
  }

  allocations.sort((a, b) => a.offset - b.offset);

  return {
    // The address as typed, so the readout can show where it sits.
    network: calculateIpv4(ip, prefix),
    allocations,
    free: free.map((run) => ({
      networkAddress: formatIpv4(run.start),
      broadcastAddress: formatIpv4(run.start + run.size - 1),
      prefix: 32 - Math.log2(run.size),
      offset: run.start - base,
      size: run.size,
    })),
    totalAddresses: size,
    usedAddresses: allocations.reduce((total, a) => total + a.blockSize, 0),
    requestedHosts: allocations.reduce((total, a) => total + a.hostsNeeded, 0),
    availableHosts: allocations.reduce((total, a) => total + a.hostsAvailable, 0),
  };
}

/**
 * Lowest legal, aligned start for a `block` inside the free runs, and the
 * runs left once it is taken. Every run is an aligned power of two, so any
 * run at least as big as `block` holds it at its own start. Only a block that
 * starts at the network (subnet zero) or ends at its broadcast (all-ones) is
 * forbidden, so the loop returns by the second candidate at the latest.
 */
function place(
  free: readonly FreeBlock[],
  block: number,
  isForbidden: (start: number, block: number) => boolean,
): { start: number; free: FreeBlock[] } | null {
  for (const [index, run] of free.entries()) {
    if (run.size < block) continue;

    for (let start = run.start; start + block <= run.start + run.size; start += block) {
      if (isForbidden(start, block)) continue;

      const rest = [
        ...cidrBlocks(run.start, start),
        ...cidrBlocks(start + block, run.start + run.size),
      ];
      return {
        start,
        free: [...free.slice(0, index), ...rest, ...free.slice(index + 1)],
      };
    }
  }
  return null;
}

/** `[start, end)` as the fewest aligned CIDR blocks, in address order. */
function cidrBlocks(start: number, end: number): FreeBlock[] {
  const blocks: FreeBlock[] = [];
  let cursor = start;
  while (cursor < end) {
    let size = 1;
    while (cursor % (size * 2) === 0 && cursor + size * 2 <= end) size *= 2;
    blocks.push({ start: cursor, size });
    cursor += size;
  }
  return blocks;
}
