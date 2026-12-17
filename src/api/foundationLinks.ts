/**
 * The link check run before a foundation version is published: every
 * reference a tool shows must open where it says it does.
 *
 * - An **RFC** is fetched once from rfc-editor.org (following its redirect to
 *   the HTML rendering) and the anchor the link points at (`section-3.1`,
 *   `appendix-B`, `page-39`) is looked for as an element id. A 404 means the
 *   RFC does not exist; a missing id means the section does not — both are
 *   **broken** and stop the publication.
 * - **Any other document** is only asked whether it answers.
 * - A site that does not answer, answers an error, or takes too long is
 *   **unverified**: a warning the administrator may publish over, because a
 *   flaky network is not evidence the link is wrong.
 *
 * `fetch` is injected so the tests never touch the network.
 */

import {
  referenceFragment,
  rfcDocumentUrl,
  referenceUrl,
  type FoundationDocument,
  type FoundationReference,
  type LinkIssue,
} from "@/lib/foundations/contract";
import { assignedTopicIds } from "@/lib/foundations/validation";

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

export type LinkCheck = {
  broken: LinkIssue[];
  unverified: LinkIssue[];
};

/** How long one document may take before it counts as not answering. */
const TIMEOUT_MS = 12_000;
/** Documents fetched at the same time. */
const CONCURRENCY = 4;
/** A generic client name: the request carries nothing about who runs the app. */
const USER_AGENT = "TCP-TRIP link check";

/** What one fetched document turned out to be. */
type Fetched =
  | { status: "ok"; html: string }
  | { status: "missing" }
  | { status: "unreachable" };

async function fetchDocument(fetchImpl: Fetch, url: string, readBody: boolean): Promise<Fetched> {
  try {
    const response = await fetchImpl(url, {
      redirect: "follow",
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 404 || response.status === 410) return { status: "missing" };
    if (!response.ok) return { status: "unreachable" };
    return { status: "ok", html: readBody ? await response.text() : "" };
  } catch {
    return { status: "unreachable" };
  }
}

/** Whether the page has an element with this id — the target of `#fragment`. */
export function hasAnchor(html: string, fragment: string): boolean {
  const escaped = fragment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\sid=["']${escaped}["']`).test(html);
}

/** Runs `task` over `items`, at most `limit` at a time. */
async function pool<T>(items: readonly T[], limit: number, task: (item: T) => Promise<void>) {
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const item = items[next++] as T;
      await task(item);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}

/**
 * Checks every reference of every topic a tool shows. Each distinct document
 * is fetched once, however many references point into it.
 */
export async function checkFoundationLinks(
  document: FoundationDocument,
  fetchImpl: Fetch = fetch,
): Promise<LinkCheck> {
  const assigned = assignedTopicIds(document);
  const references: { topicId: string; index: number; reference: FoundationReference }[] = [];

  for (const topic of document.topics) {
    if (!assigned.has(topic.id)) continue;
    topic.references.forEach((reference, index) => {
      references.push({ topicId: topic.id, index, reference });
    });
  }

  const documentUrl = (reference: FoundationReference) =>
    reference.kind === "rfc" ? rfcDocumentUrl(reference.rfc) : reference.url;

  // One fetch per document. RFCs need their body (anchors); others do not.
  const needed = new Map<string, boolean>();
  for (const { reference } of references) {
    const url = documentUrl(reference);
    needed.set(url, (needed.get(url) ?? false) || reference.kind === "rfc");
  }

  const fetched = new Map<string, Fetched>();
  await pool([...needed.entries()], CONCURRENCY, async ([url, readBody]) => {
    fetched.set(url, await fetchDocument(fetchImpl, url, readBody));
  });

  const result: LinkCheck = { broken: [], unverified: [] };

  for (const { topicId, index, reference } of references) {
    const page = fetched.get(documentUrl(reference)) ?? { status: "unreachable" };
    const issue = (reason: LinkIssue["reason"]): LinkIssue => ({
      topicId,
      index,
      url: referenceUrl(reference),
      reason,
    });

    if (page.status === "unreachable") {
      result.unverified.push(issue("unreachable"));
      continue;
    }

    if (reference.kind === "document") {
      // A document that is gone is as broken as a missing RFC, but its site
      // is not ours to interpret: report it, do not block on it.
      if (page.status === "missing") result.unverified.push(issue("not-found"));
      continue;
    }

    if (page.status === "missing") {
      result.broken.push(issue("not-found"));
      continue;
    }

    const fragment = referenceFragment(reference);
    if (fragment !== null && !hasAnchor(page.html, fragment)) {
      result.broken.push(issue("no-anchor"));
    }
  }

  return result;
}
