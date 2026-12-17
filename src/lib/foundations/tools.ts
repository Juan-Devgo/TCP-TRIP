import type { PagePath } from "@/config/navigation";

/**
 * Every tool that shows a theoretical foundation, keyed by a stable id that
 * the stored foundation document uses to assign topics to it. **Never rename
 * an id**: published versions reference it.
 *
 * A new tool joins by adding one entry here and rendering
 * `<ToolFoundation tool="…" />` last in its page; its content is then written
 * by an administrator. The page path is what the admin panel names the tool
 * by (through the sidebar's label), so there is no second display name to
 * keep in step.
 *
 * The path import is type-only: the server validates tool ids against this
 * list without pulling the navigation tree (and its icons) in.
 */
export const FOUNDATION_TOOLS = [
  { id: "number-base-converter", path: "/tools/converters/number-bases" },
  { id: "ascii-converter", path: "/tools/converters/ascii" },
  { id: "base64-converter", path: "/tools/converters/base64" },
  { id: "ipv4-calculator", path: "/tools/calculators/ipv4" },
  { id: "ipv4-fragmentation", path: "/tools/calculators/fragmentation" },
  { id: "ipv4-checksum", path: "/tools/calculators/checksum" },
  { id: "hash-calculator", path: "/tools/calculators/hash" },
  { id: "protocol-builder", path: "/generic-protocol/new" },
  { id: "header-encoder", path: "/generic-protocol/encoder" },
  { id: "header-decoder", path: "/generic-protocol/decoder" },
] as const satisfies readonly { id: string; path: PagePath }[];

export type FoundationToolId = (typeof FOUNDATION_TOOLS)[number]["id"];

const TOOL_IDS: ReadonlySet<string> = new Set(FOUNDATION_TOOLS.map((tool) => tool.id));

export function isFoundationToolId(value: unknown): value is FoundationToolId {
  return typeof value === "string" && TOOL_IDS.has(value);
}
