import { rfc, type ToolFoundation } from "@/lib/foundations/contract";
import { RFC } from "@/lib/foundations/references";

const KEY = "tools.ipv4Calculator.foundation";

/** RFC 1812, 4.2.2.11: subnet zero and the all-ones subnet may be used. */
const ROUTER_REQUIREMENTS = rfc(1812, "Requirements for IP Version 4 Routers", {
  section: "4.2.2.11",
  page: 49,
});

/** What the IPv4 calculator rests on, shown below the tool. */
export const IPV4_CALCULATOR_FOUNDATION: ToolFoundation = {
  topics: [
    {
      key: `${KEY}.mask`,
      references: [
        RFC.cidr({ section: "3.1" }),
        RFC.subnetting({ section: "2.1", page: 4 }),
        // 3.2.1.3 has no anchor in the plain-text RFC: it starts on page 29.
        RFC.hostRequirements({ section: "3.2.1.3", page: 29 }),
      ],
    },
    {
      key: `${KEY}.classes`,
      references: [
        RFC.ip({ section: "3.2" }),
        rfc(1112, "Host Extensions for IP Multicasting", { section: "4" }),
        RFC.cidr({ section: "2" }),
      ],
    },
    {
      key: `${KEY}.subnets`,
      references: [
        // "Special Addresses", inside 2.1, is on page 6.
        RFC.subnetting({ section: "2.1", page: 6 }),
        rfc(1878, "Variable Length Subnet Table For IPv4", { page: 3 }),
        // The DISCUSSION that calls the old restriction meaningless is on page 49.
        ROUTER_REQUIREMENTS,
      ],
    },
    {
      key: `${KEY}.fixedLength`,
      references: [
        RFC.subnetting({ section: "2.1", page: 4 }),
        rfc(1878, "Variable Length Subnet Table For IPv4", { page: 3 }),
      ],
    },
    {
      key: `${KEY}.variableLength`,
      references: [
        rfc(1878, "Variable Length Subnet Table For IPv4", { page: 3 }),
        RFC.cidr({ section: "3.1" }),
        ROUTER_REQUIREMENTS,
      ],
    },
    {
      key: `${KEY}.otherForms`,
      references: [
        rfc(1035, "Domain Names - Implementation and Specification", { section: "3.5" }),
        rfc(4291, "IP Version 6 Addressing Architecture", { section: "2.5.5.2" }),
      ],
    },
  ],
};
