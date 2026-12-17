import type { PagePath } from "@/config/navigation";

/**
 * The box of each page's column, as Tailwind classes. `TabHost` applies them
 * to the tab panel (which already centers it with `mx-auto w-full`), so this
 * is the one place to tune how much room a page gets, how far it sits from the
 * sidebar and the window edge, and how much air it has above and below.
 *
 * Keyed on `PagePath`, like `PAGE_COMPONENTS`: a new page fails `bun run
 * typecheck` until it declares its layout, and a stale path is an error too.
 *
 * The classes are written out in full on purpose — Tailwind finds them by
 * scanning the source, so a class built by concatenation would never be
 * generated.
 */

/**
 * Every tool: wide enough for its theoretical foundation to sit in two
 * columns, with room above the tool and below the foundation. A tool that
 * reads better narrower (the number-base keypad) caps its own card; the
 * column stays wide so the foundation below it does not.
 */
const TOOL_LAYOUT = "max-w-7xl px-6 py-8 sm:py-12 lg:px-10";

/** The protocol builder: its diagram takes the whole width. */
const BUILDER_LAYOUT = "max-w-none px-4 py-6 sm:py-8";

export const PAGE_LAYOUT: Record<PagePath, string> = {
  "/tools/converters/number-bases": TOOL_LAYOUT,
  "/tools/converters/ascii": TOOL_LAYOUT,
  "/tools/converters/base64": TOOL_LAYOUT,
  "/tools/calculators/ipv4": TOOL_LAYOUT,
  "/tools/calculators/fragmentation": TOOL_LAYOUT,
  "/tools/calculators/checksum": TOOL_LAYOUT,
  "/tools/calculators/hash": TOOL_LAYOUT,
  "/theory/presentations": "max-w-[42em] px-6",
  "/teacher/presentations/new": "max-w-none px-4",
  "/teacher/presentations/mine": "max-w-none px-4",
  "/teacher/exercises/new": "max-w-[42em] px-6",
  "/teacher/exercises/mine": "max-w-[42em] px-6",
  "/teacher/courses/mine": "max-w-[42em] px-6",
  "/teacher/courses/assign": "max-w-[42em] px-6",
  "/admin/users": "max-w-[42em] px-6",
  "/admin/teachers": "max-w-[42em] px-6",
  "/admin/presentations": "max-w-[42em] px-6",
  "/admin/theory": "max-w-[42em] px-6",
  "/admin/foundations": "max-w-[42em] px-6",
  "/generic-protocol/new": BUILDER_LAYOUT,
  "/generic-protocol/mine": "max-w-none px-4",
  "/generic-protocol/encoder": TOOL_LAYOUT,
  "/generic-protocol/decoder": TOOL_LAYOUT,
};

/** The not-found page and any path that is not a registered page. */
export const DEFAULT_PAGE_LAYOUT = "max-w-[42em] px-6";

/** Home: wide enough for a three-column grid of tool cards. */
export const HOME_PAGE_LAYOUT = "max-w-5xl px-6";

export function pageLayout(path: string): string {
  return PAGE_LAYOUT[path as PagePath] ?? DEFAULT_PAGE_LAYOUT;
}
