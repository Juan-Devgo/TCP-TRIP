/**
 * The theoretical foundation every tool shows below itself: short topics a
 * student can read on their own, each one pointing at the exact place in the
 * standard where the rule it explains lives.
 *
 * The content is **data an administrator manages** (`Administrador ›
 * Fundamentación teórica`), not code: one `FoundationDocument` holds a library
 * of bilingual topics and, per tool, which of them it shows and in what order.
 * The admin edits a draft of that document and publishes it as a numbered
 * version; every tool reads the latest version. A tool only names its id
 * (`src/lib/foundations/tools.ts`); the section, the toolbar button and the
 * link building are shared.
 *
 * Pure data and pure functions — no React, no SQL — so the browser, the server
 * and the tests read the same thing.
 */

import type { FoundationToolId } from "@/lib/foundations/tools";

/** Where the RFC Editor serves every RFC as HTML with stable anchors. */
const RFC_BASE_URL = "https://www.rfc-editor.org/rfc/rfc";

/** The languages every topic is written in. Both are required to publish. */
export const FOUNDATION_LANGUAGES = ["es", "en"] as const;
export type FoundationLanguage = (typeof FOUNDATION_LANGUAGES)[number];

/** One string per language. */
export type LocalizedText = Record<FoundationLanguage, string>;

/**
 * A place inside an RFC. The visible label always names the section or
 * appendix; `page` only steers the link, for the RFCs converted from plain
 * text whose deeper subsections (RFC 1122, 3.2.1.3) and appendices (RFC 791,
 * B) have no anchor of their own — there the link opens the page where the
 * section starts instead of the top of the document.
 */
export type RfcLocator =
  | { section: string; appendix?: never; page?: number }
  | { appendix: string; section?: never; page?: number }
  | { section?: never; appendix?: never; page?: number };

export type RfcReference = {
  kind: "rfc";
  rfc: number;
  /** The RFC's own title, in English: it is a proper name, not copy. */
  title: string;
} & RfcLocator;

/** Any other document a topic cites: FIPS 180-4, the Unicode Standard, an IANA registry. */
export type DocumentReference = {
  kind: "document";
  /** The document's own name, shown as the link text. */
  title: string;
  url: string;
};

export type FoundationReference = RfcReference | DocumentReference;

/** One card of a foundation section. */
export type FoundationTopic = {
  /** Stable id: assignments point at it, so it never changes once created. */
  id: string;
  /** A short heading. */
  title: LocalizedText;
  /** Markdown: a couple of short paragraphs, a list at most. */
  body: LocalizedText;
  /** At least one to publish: a topic that cites nothing is an opinion, not a foundation. */
  references: FoundationReference[];
};

export const FOUNDATION_SCHEMA_VERSION = 1;

/**
 * Everything the foundations are: the topic library and, per tool, the ids of
 * the topics it shows, in order. A topic may be shown by several tools (the
 * header diagram of the three protocol tools) and is then written once.
 */
export type FoundationDocument = {
  schemaVersion: typeof FOUNDATION_SCHEMA_VERSION;
  topics: FoundationTopic[];
  tools: Partial<Record<FoundationToolId, string[]>>;
};

/** What a tool receives: its published topics, resolved and in order. */
export type ToolFoundationView = {
  /** The published version they come from; `null` before anything was published. */
  version: number | null;
  topics: FoundationTopic[];
};

/* ------------------------------------------------------------------ limits */

export const MAX_FOUNDATION_TOPICS = 200;
export const MAX_TOPICS_PER_TOOL = 20;
export const MAX_REFERENCES_PER_TOPIC = 10;
export const MAX_TOPIC_TITLE_LENGTH = 120;
export const MAX_TOPIC_BODY_LENGTH = 4000;
export const MAX_REFERENCE_TITLE_LENGTH = 300;
export const MAX_REFERENCE_URL_LENGTH = 500;
export const MAX_RFC_NUMBER = 99999;
export const MAX_RFC_PAGE = 999;

/* ----------------------------------------------------------------- helpers */

export function emptyFoundationDocument(): FoundationDocument {
  return { schemaVersion: FOUNDATION_SCHEMA_VERSION, topics: [], tools: {} };
}

/** `rfc(791, "Internet Protocol", { section: "3.1" })`, terse to write in a test or a seed. */
export function rfc(
  number: number,
  title: string,
  locator: RfcLocator = {},
): RfcReference {
  return { kind: "rfc", rfc: number, title, ...locator };
}

export function documentRef(title: string, url: string): DocumentReference {
  return { kind: "document", title, url };
}

/**
 * The fragment a reference's link points at inside its RFC (`section-3.1`,
 * `appendix-B`, `page-39`), or `null` for the top of the document. The link
 * checker looks for exactly this anchor.
 */
export function referenceFragment(reference: RfcReference): string | null {
  if (reference.page !== undefined) return `page-${reference.page}`;
  if (reference.section !== undefined) return `section-${reference.section}`;
  if (reference.appendix !== undefined) return `appendix-${reference.appendix}`;
  return null;
}

/** The RFC's own address, without a fragment. */
export function rfcDocumentUrl(number: number): string {
  return `${RFC_BASE_URL}${number}`;
}

/** The link a reference opens, deep into the cited section when the document allows it. */
export function referenceUrl(reference: FoundationReference): string {
  if (reference.kind === "document") return reference.url;

  const fragment = referenceFragment(reference);
  const base = rfcDocumentUrl(reference.rfc);
  return fragment === null ? base : `${base}#${fragment}`;
}

/** The language a topic is read in, from the app's current i18n language. */
export function foundationLanguage(language: string | undefined): FoundationLanguage {
  return language?.toLowerCase().startsWith("es") ? "es" : "en";
}

/** A tool's topics, resolved and in order. An id with no topic behind it is skipped. */
export function topicsForTool(
  document: FoundationDocument,
  tool: FoundationToolId,
): FoundationTopic[] {
  const byId = new Map(document.topics.map((topic) => [topic.id, topic]));
  return (document.tools[tool] ?? []).flatMap((id) => {
    const topic = byId.get(id);
    return topic ? [topic] : [];
  });
}

/* ------------------------------------------------------ versions and draft */

/** Who published the content the app ships with (the seed), instead of an admin's id. */
export const SYSTEM_PUBLISHER = "system";

/** One line of the history. */
export type FoundationVersionSummary = {
  version: number;
  publishedAt: string;
  /** A snapshot of the publisher's name at the time. */
  publishedByName: string;
  /** Shipped with the app rather than published by an administrator. */
  system: boolean;
  /** The version whose content this one restored, when it is a revert. */
  revertedFrom: number | null;
};

export type FoundationVersion = FoundationVersionSummary & {
  document: FoundationDocument;
};

/** The administrators' shared draft. */
export type FoundationDraft = {
  document: FoundationDocument;
  /** Name it when saving: a save over a newer revision is a conflict. */
  revision: number;
  updatedAt: string | null;
};

/** Everything the admin panel loads in one request. */
export type FoundationAdminView = {
  draft: FoundationDraft;
  published: FoundationVersion | null;
};

/**
 * A reference the link check could not confirm. `topicId` and `index` point
 * at the reference inside the draft, so the panel can name it.
 */
export type LinkIssue = {
  topicId: string;
  index: number;
  url: string;
  /**
   * `not-found`: the RFC does not exist. `no-anchor`: it exists but has no
   * such section, appendix or page. `unreachable`: the site did not answer
   * (or answered an error) — a warning, never a refusal.
   */
  reason: "not-found" | "no-anchor" | "unreachable";
};
