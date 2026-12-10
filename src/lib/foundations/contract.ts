/**
 * The theoretical foundation every tool shows below itself: short topics a
 * student can read on their own, each one pointing at the exact place in the
 * standard where the rule it explains lives.
 *
 * A tool owns only its content — which topics, which references — in a
 * `foundation.ts` next to its barrel; the section, the toolbar button that
 * scrolls to it and the link building are shared (`ToolFoundation` in
 * `src/components/common/`, the helpers below). Pure data and pure functions:
 * no React, so the client and the tests read the same thing.
 *
 * Copy lives in the locale files, never here: a topic names its i18n key and
 * the section reads `<key>.title` and `<key>.body` (markdown) from it.
 */

/** Where the RFC Editor serves every RFC as HTML with stable anchors. */
const RFC_BASE_URL = "https://www.rfc-editor.org/rfc/rfc";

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

export type FoundationTopic = {
  /**
   * The i18n key the topic's copy hangs from: `<key>.title` (a short
   * heading) and `<key>.body` (markdown: a couple of short paragraphs, a
   * list at most) must exist in every locale.
   */
  key: string;
  /** At least one: a topic that cites nothing is an opinion, not a foundation. */
  references: readonly [FoundationReference, ...FoundationReference[]];
};

export type ToolFoundation = {
  topics: readonly [FoundationTopic, ...FoundationTopic[]];
};

/** `rfc(791, "Internet Protocol", { section: "3.1" })` — terse to write in a foundation file. */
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

/** The link a reference opens, deep into the cited section when the document allows it. */
export function referenceUrl(reference: FoundationReference): string {
  if (reference.kind === "document") return reference.url;

  const base = `${RFC_BASE_URL}${reference.rfc}`;
  if (reference.page !== undefined) return `${base}#page-${reference.page}`;
  if (reference.section !== undefined) return `${base}#section-${reference.section}`;
  if (reference.appendix !== undefined) return `${base}#appendix-${reference.appendix}`;
  return base;
}

/** Every i18n key a foundation needs, so a test can check both locales carry them. */
export function foundationKeys(foundation: ToolFoundation): string[] {
  return foundation.topics.flatMap((topic) => [`${topic.key}.title`, `${topic.key}.body`]);
}
