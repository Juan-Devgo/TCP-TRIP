import type { LucideIcon } from "lucide-react";
import {
  ArrowLeftRight,
  Binary,
  BookOpenText,
  Calculator,
  FolderOpen,
  GraduationCap,
  Hammer,
  ListTree,
  MonitorPlay,
  NotebookPen,
  Presentation,
  ScanSearch,
  ShieldCheck,
  Users,
} from "lucide-react";

import type { AppRole } from "@/lib/auth/roles";

/**
 * The single source of navigation truth: sidebar, breadcrumb, tab registry and
 * the `TabHost` component map are all derived from this tree.
 *
 * Adding a page = adding one node here (segment + titleKey [+ icon] [+ page])
 * and one entry in `PAGE_COMPONENTS` (`TabHost`). Paths are never written by
 * hand — they are the join of a node's ancestors' segments — so the sidebar
 * link, the tab registry and the breadcrumb label cannot drift apart.
 *
 * Metadata only — no JSX, no feature imports — so the pure tab state layer
 * (`src/lib/tabs.ts`) can import it without pulling in the page components.
 */
export type NavNode = {
  /** One path segment. The full path is the join with its ancestors. */
  readonly segment: string;
  /** i18n key. The same key labels the sidebar entry, the tab and the crumb. */
  readonly titleKey: string;
  /** Sidebar icon. Groups (depth 0) don't take one. */
  readonly icon?: LucideIcon;
  /**
   * Present = this node opens as a tab. Its width and padding are not set
   * here: they live in `PAGE_LAYOUT` (`src/config/pageLayout.ts`).
   */
  readonly page?: true;
  /**
   * Present = a branch: a sidebar group (depth 0) or a collapsible section
   * (depth 1). An empty array is a section that has no pages yet — it renders
   * the "no items" hint. Absent = a leaf link.
   */
  readonly children?: readonly NavNode[];
  /**
   * Roles the sidebar shows this node to. Absent = everyone.
   *
   * **Cosmetic, not access control**: it keeps a teacher's editor out of a
   * student's sidebar, and nothing more. The real check is the role the server
   * resolves from Clerk on every request (`src/api/auth.ts`), so a hidden path
   * typed by hand renders and then gets a 403 from every call it makes.
   */
  readonly roles?: readonly AppRole[];
  /**
   * Present = registered (it opens as a tab, labels its crumb) but **not
   * listed** in the sidebar: a page reached only through links that point
   * inside it, like the Theory reader.
   */
  readonly hidden?: true;
};

export const NAVIGATION = [
  {
    segment: "tools",
    titleKey: "sidebar.groups.tools",
    children: [
      {
        segment: "converters",
        titleKey: "sidebar.tools.converters",
        icon: ArrowLeftRight,
        children: [
          {
            segment: "number-bases",
            titleKey: "sidebar.converters.numberBases",
            page: true,
          },
          {
            segment: "ascii",
            titleKey: "sidebar.converters.ascii",
            page: true,
          },
          {
            segment: "base64",
            titleKey: "sidebar.converters.base64",
            page: true,
          },
        ],
      },
      {
        segment: "calculators",
        titleKey: "sidebar.tools.calculators",
        icon: Calculator,
        children: [
          {
            segment: "ipv4",
            titleKey: "sidebar.calculators.ipv4",
            page: true,
          },
          {
            segment: "fragmentation",
            titleKey: "sidebar.calculators.fragmentation",
            page: true,
          },
          {
            segment: "checksum",
            titleKey: "sidebar.calculators.checksum",
            page: true,
          },
          {
            segment: "hash",
            titleKey: "sidebar.calculators.hash",
            page: true,
          },
        ],
      },
    ],
  },
  {
    segment: "theory",
    titleKey: "sidebar.groups.theory",
    // No static entry is listed: the whole group is built by an administrator
    // (`theory_sections`) and appended at runtime by `AppSidebar`. The node
    // below only hosts the reader every entry opens.
    children: [
      {
        // The reader of what teachers publish. One page for everyone: a
        // published presentation is educational content, so there is no role
        // on it — and reading one is navigation *inside* this tab, at
        // `/theory/presentations/<slug>`.
        //
        // `hidden`: its root is an empty state with nothing to offer, so the
        // sidebar does not list it. It still has to be a page — the tab the
        // menu entries open — so it stays registered.
        segment: "presentations",
        titleKey: "sidebar.theory.presentations",
        icon: Presentation,
        page: true,
        hidden: true,
      },
    ],
  },
  /**
   * The teacher's own group. Everything in it is authoring, and the whole
   * group is hidden from a student — cosmetically: every page below makes
   * requests the server refuses without the teacher role.
   */
  {
    segment: "teacher",
    titleKey: "sidebar.groups.teacher",
    roles: ["teacher"],
    children: [
      {
        segment: "presentations",
        titleKey: "sidebar.teacher.presentations",
        icon: MonitorPlay,
        children: [
          {
            segment: "new",
            titleKey: "sidebar.presentations.new",
            page: true,
          },
          {
            segment: "mine",
            titleKey: "sidebar.presentations.mine",
            page: true,
          },
        ],
      },
      {
        segment: "exercises",
        titleKey: "sidebar.teacher.exercises",
        icon: NotebookPen,
        children: [
          { segment: "new", titleKey: "sidebar.exercises.new", page: true },
          { segment: "mine", titleKey: "sidebar.exercises.mine", page: true },
        ],
      },
      {
        segment: "courses",
        titleKey: "sidebar.teacher.courses",
        icon: GraduationCap,
        children: [
          { segment: "mine", titleKey: "sidebar.courses.mine", page: true },
          { segment: "assign", titleKey: "sidebar.courses.assign", page: true },
        ],
      },
    ],
  },
  /**
   * The administrator's group: the two places this app acts on other people's
   * accounts and content, plus the Theory menu and the tools' theoretical
   * foundation they curate.
   */
  {
    segment: "admin",
    titleKey: "sidebar.groups.admin",
    roles: ["admin"],
    children: [
      {
        segment: "users",
        titleKey: "sidebar.admin.users",
        icon: Users,
        page: true,
      },
      {
        segment: "teachers",
        titleKey: "sidebar.admin.teachers",
        icon: GraduationCap,
        page: true,
      },
      {
        segment: "presentations",
        titleKey: "sidebar.admin.presentations",
        icon: ShieldCheck,
        page: true,
      },
      {
        segment: "theory",
        titleKey: "sidebar.admin.theory",
        icon: ListTree,
        page: true,
      },
      {
        segment: "foundations",
        titleKey: "sidebar.admin.foundations",
        icon: BookOpenText,
        page: true,
      },
    ],
  },
  {
    segment: "generic-protocol",
    titleKey: "sidebar.groups.protocol",
    children: [
      {
        segment: "new",
        titleKey: "sidebar.protocol.builder",
        icon: Hammer,
        page: true,
      },
      {
        segment: "mine",
        titleKey: "sidebar.protocol.mine",
        icon: FolderOpen,
        page: true,
      },
      {
        segment: "encoder",
        titleKey: "sidebar.protocol.encoder",
        icon: Binary,
        page: true,
      },
      {
        segment: "decoder",
        titleKey: "sidebar.protocol.decoder",
        icon: ScanSearch,
        page: true,
      },
    ],
  },
] as const satisfies readonly NavNode[];

/** Home is deliberately absent from the tree: it is the empty state, not a tab. */
export const HOME_PATH = "/";

/**
 * Every tab-openable pathname, as a literal union built from the tree above.
 * `TabHost` keys its component map on it, so a stale or misspelled path is a
 * compile error instead of a tab that silently falls back to the placeholder.
 */
export type PagePath = PagePathsOf<typeof NAVIGATION, "">;

type PagePathsOf<Nodes, Prefix extends string> = Nodes extends readonly [
  infer Head,
  ...infer Tail,
]
  ? (Head extends { readonly segment: infer S extends string }
      ?
          | (Head extends { readonly page: unknown } ? `${Prefix}/${S}` : never)
          | (Head extends { readonly children: infer C }
              ? PagePathsOf<C, `${Prefix}/${S}`>
              : never)
      : never)
      | PagePathsOf<Tail, Prefix>
  : never;

/** A node with its resolved absolute path — what the sidebar renders. */
export type NavItem = {
  path: string;
  titleKey: string;
  icon?: LucideIcon;
  /** The tab this item opens, or `null` for a pure grouping node. */
  page: PageDefinition | null;
  /** `true` for a group/section (renders a collapsible), `false` for a link. */
  branch: boolean;
  /** Roles the sidebar shows this to. Absent = everyone. See `NavNode`. */
  roles?: readonly AppRole[];
  /** Registered but not listed in the sidebar. See `NavNode`. */
  hidden: boolean;
  children: NavItem[];
};

/** What the tab layer needs: the pathname that opens a tab, and its label. */
export type PageDefinition = {
  path: string;
  titleKey: string;
  /** Roles the sidebar offers the page to. Absent = everyone. See `NavNode`. */
  roles?: readonly AppRole[];
};

function build(nodes: readonly NavNode[], prefix: string): NavItem[] {
  return nodes.map((node) => {
    const path = `${prefix}/${node.segment}`;
    return {
      path,
      titleKey: node.titleKey,
      ...(node.icon ? { icon: node.icon } : {}),
      page: node.page
        ? {
            path,
            titleKey: node.titleKey,
            ...(node.roles ? { roles: node.roles } : {}),
          }
        : null,
      branch: node.children !== undefined,
      ...(node.roles ? { roles: node.roles } : {}),
      hidden: node.hidden === true,
      children: build(node.children ?? [], path),
    };
  });
}

/** The tree with absolute paths. Top level = sidebar groups. */
export const NAV_TREE: NavItem[] = build(NAVIGATION, "");

const ITEMS_BY_PATH = new Map<string, NavItem>();
for (const item of flatten(NAV_TREE)) ITEMS_BY_PATH.set(item.path, item);

function* flatten(items: NavItem[]): Generator<NavItem> {
  for (const item of items) {
    yield item;
    yield* flatten(item.children);
  }
}

/** Every page that opens as a tab, in sidebar order. */
export const PAGES: PageDefinition[] = [...ITEMS_BY_PATH.values()]
  .map((item) => item.page)
  .filter((page): page is PageDefinition => page !== null);

/** Any node, page or grouping — the breadcrumb resolves its labels with this. */
export function findNavItem(path: string): NavItem | undefined {
  return ITEMS_BY_PATH.get(path);
}

export function findPage(path: string): PageDefinition | undefined {
  return ITEMS_BY_PATH.get(path)?.page ?? undefined;
}

export function isPagePath(path: string): boolean {
  return findPage(path) !== undefined;
}

/**
 * Whether a role sees a node in the sidebar. Every navigation filter goes
 * through this, so "absent means everyone" is decided in exactly one place.
 */
export function isVisibleTo(
  item: { roles?: readonly AppRole[] },
  role: AppRole,
): boolean {
  return item.roles === undefined || item.roles.includes(role);
}
