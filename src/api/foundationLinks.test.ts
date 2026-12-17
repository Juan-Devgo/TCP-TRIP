import { describe, expect, test } from "bun:test";

import { checkFoundationLinks, hasAnchor } from "@/api/foundationLinks";
import { documentRef, rfc, type FoundationDocument } from "@/lib/foundations/contract";

/** A fake rfc-editor.org: RFC 791 exists with two anchors, anything else is a 404. */
function fakeFetch(calls: string[] = []) {
  return async (url: string): Promise<Response> => {
    calls.push(url);
    if (url.endsWith("/rfc791")) {
      return new Response('<span id="section-3.1"></span><a id="page-39"></a>', { status: 200 });
    }
    if (url.startsWith("https://down.example")) throw new Error("timeout");
    if (url.startsWith("https://ok.example")) return new Response("", { status: 200 });
    return new Response("not found", { status: 404 });
  };
}

function document(references: FoundationDocument["topics"][number]["references"], shown = true) {
  const doc: FoundationDocument = {
    schemaVersion: 1,
    topics: [
      { id: "t", title: { es: "T", en: "T" }, body: { es: "B", en: "B" }, references },
    ],
    tools: shown ? { "ipv4-calculator": ["t"] } : {},
  };
  return doc;
}

describe("hasAnchor", () => {
  test("matches an element id exactly, dots included", () => {
    expect(hasAnchor('<p id="section-3.1">', "section-3.1")).toBe(true);
    expect(hasAnchor('<p id="section-301">', "section-3.1")).toBe(false);
    expect(hasAnchor('<a href="#section-3.1">', "section-3.1")).toBe(false);
  });
});

describe("checkFoundationLinks", () => {
  test("an existing section or page passes, and one fetch serves both", async () => {
    const calls: string[] = [];
    const result = await checkFoundationLinks(
      document([
        rfc(791, "Internet Protocol", { section: "3.1" }),
        rfc(791, "Internet Protocol", { appendix: "B", page: 39 }),
      ]),
      fakeFetch(calls),
    );
    expect(result).toEqual({ broken: [], unverified: [] });
    expect(calls).toEqual(["https://www.rfc-editor.org/rfc/rfc791"]);
  });

  test("a missing anchor and a missing RFC are broken", async () => {
    const result = await checkFoundationLinks(
      document([
        rfc(791, "Internet Protocol", { section: "9.9" }),
        rfc(99999, "Nothing", { section: "1" }),
      ]),
      fakeFetch(),
    );
    expect(result.broken.map((issue) => [issue.index, issue.reason])).toEqual([
      [0, "no-anchor"],
      [1, "not-found"],
    ]);
  });

  test("a site that does not answer is only a warning", async () => {
    const result = await checkFoundationLinks(
      document([documentRef("Down", "https://down.example/x"), documentRef("Ok", "https://ok.example")]),
      fakeFetch(),
    );
    expect(result.broken).toEqual([]);
    expect(result.unverified).toEqual([
      { topicId: "t", index: 0, url: "https://down.example/x", reason: "unreachable" },
    ]);
  });

  test("a topic no tool shows is not checked", async () => {
    const calls: string[] = [];
    await checkFoundationLinks(document([rfc(99999, "Nothing")], false), fakeFetch(calls));
    expect(calls).toEqual([]);
  });
});
