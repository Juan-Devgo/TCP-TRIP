/**
 * What the example action cycles through, one list per mode. Data only: the
 * component loads them, `examples.test.ts` checks that every one computes.
 */

import type { FixedMethod } from "@/features/ipv4-calculator/lib/flsm";

/** Cycled by the example action, one list per mode. */
export const NETWORK_EXAMPLES: { ip: string; mask: number }[] = [
  { ip: "10.25.30.1", mask: 8 },
  { ip: "172.16.50.10", mask: 16 },
  { ip: "192.168.1.100", mask: 24 },
  { ip: "196.18.137.1", mask: 18 },
  { ip: "224.0.0.5", mask: 27 },
  { ip: "240.0.0.1", mask: 29 },
];

/** Each one starts from a different method, so cycling them shows all three. */
export const FIXED_EXAMPLES: {
  ip: string;
  mask: number;
  method: FixedMethod;
  value: number;
}[] = [
  { ip: "192.168.1.100", mask: 24, method: "bits", value: 3 },
  { ip: "172.16.50.10", mask: 16, method: "subnets", value: 10 },
  { ip: "192.168.10.0", mask: 24, method: "hosts", value: 30 },
  { ip: "10.25.30.1", mask: 8, method: "bits", value: 5 },
  { ip: "196.18.137.1", mask: 18, method: "subnets", value: 6 },
  { ip: "172.20.0.0", mask: 20, method: "hosts", value: 500 },
];

/**
 * Segment names are i18n keys under `vlsm.sampleNames`. Every example fits
 * under the classic rule too, so it loads whatever the subnet-zero switch says.
 */
export const VARIABLE_EXAMPLES: {
  ip: string;
  mask: number;
  requirements: { name: string; hosts: number }[];
}[] = [
  {
    ip: "192.168.10.0",
    mask: 24,
    requirements: [
      { name: "sales", hosts: 50 },
      { name: "support", hosts: 25 },
      { name: "servers", hosts: 12 },
      { name: "management", hosts: 6 },
      { name: "wan", hosts: 2 },
    ],
  },
  {
    ip: "172.16.0.0",
    mask: 21,
    requirements: [
      { name: "lab", hosts: 300 },
      { name: "wifi", hosts: 200 },
      { name: "management", hosts: 60 },
      { name: "wan", hosts: 2 },
      { name: "wan", hosts: 2 },
    ],
  },
  {
    ip: "10.10.0.0",
    mask: 16,
    requirements: [
      { name: "campus", hosts: 4000 },
      { name: "library", hosts: 1000 },
      { name: "lab", hosts: 500 },
      { name: "servers", hosts: 100 },
      { name: "wan", hosts: 2 },
    ],
  },
];
