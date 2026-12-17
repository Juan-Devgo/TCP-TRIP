import { describe, expect, test } from "bun:test";

import {
  documentRef,
  rfc,
  type FoundationDocument,
  type FoundationTopic,
} from "@/lib/foundations/contract";
import {
  countChanges,
  parseFoundationDocument,
  publishProblems,
  SECTION_SIGN,
  sectionSignTopics,
  toolChanged,
} from "@/lib/foundations/validation";

function topic(id: string, overrides: Partial<FoundationTopic> = {}): FoundationTopic {
  return {
    id,
    title: { es: `Tema ${id}`, en: `Topic ${id}` },
    body: { es: "Cuerpo", en: "Body" },
    references: [rfc(791, "Internet Protocol", { section: "3.1" })],
    ...overrides,
  };
}

function document(overrides: Partial<FoundationDocument> = {}): FoundationDocument {
  return {
    schemaVersion: 1,
    topics: [topic("a"), topic("b")],
    tools: { "ipv4-calculator": ["a", "b"] },
    ...overrides,
  };
}

describe("parseFoundationDocument", () => {
  test("accepts a valid document and drops unknown keys", () => {
    const parsed = parseFoundationDocument({ ...document(), extra: true });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect("extra" in parsed.document).toBe(false);
  });

  test("accepts an incomplete draft: empty language, no references", () => {
    const parsed = parseFoundationDocument(
      document({ topics: [topic("a", { title: { es: "", en: "" }, references: [] }), topic("b")] }),
    );
    expect(parsed.ok).toBe(true);
  });

  test.each([
    ["an unknown tool", document({ tools: { nope: ["a"] } as FoundationDocument["tools"] })],
    ["an unknown topic", document({ tools: { "ipv4-calculator": ["z"] } })],
    ["a topic twice in one tool", document({ tools: { "ipv4-calculator": ["a", "a"] } })],
    ["a repeated topic id", document({ topics: [topic("a"), topic("a")], tools: {} })],
    [
      "a section and an appendix at once",
      document({
        topics: [topic("a", { references: [{ kind: "rfc", rfc: 791, title: "IP", section: "3.1", appendix: "B" } as never] })],
        tools: {},
      }),
    ],
    [
      "a malformed section",
      document({ topics: [topic("a", { references: [rfc(791, "IP", { section: "tres" })] })], tools: {} }),
    ],
    [
      "a document over http",
      document({ topics: [topic("a", { references: [documentRef("X", "http://example.com")] })], tools: {} }),
    ],
    [
      "an RFC without a title",
      document({ topics: [topic("a", { references: [rfc(791, " ")] })], tools: {} }),
    ],
  ])("refuses %s", (_, value) => {
    expect(parseFoundationDocument(value).ok).toBe(false);
  });

  test("refuses anything that is not a document", () => {
    expect(parseFoundationDocument(null).ok).toBe(false);
    expect(parseFoundationDocument({ schemaVersion: 2, topics: [], tools: {} }).ok).toBe(false);
  });
});

describe("sectionSignTopics", () => {
  test("finds the sign in a title, a body or a reference", () => {
    const found = sectionSignTopics(
      document({
        topics: [
          topic("a", { body: { es: `RFC 791 ${SECTION_SIGN}3.1`, en: "ok" } }),
          topic("b"),
          topic("c", { references: [documentRef(`Doc ${SECTION_SIGN}2`, "https://x.org")] }),
        ],
        tools: {},
      }),
    );
    expect(found).toEqual(["a", "c"]);
  });
});

describe("publishProblems", () => {
  test("names every missing language and missing reference of a shown topic", () => {
    const problems = publishProblems(
      document({
        topics: [
          topic("a", { title: { es: "Título", en: " " }, references: [] }),
          topic("b", { body: { es: "", en: "Body" } }),
        ],
      }),
    );
    expect(problems).toEqual([
      { topicId: "a", kind: "title", language: "en" },
      { topicId: "a", kind: "references" },
      { topicId: "b", kind: "body", language: "es" },
    ]);
  });

  test("ignores a topic no tool shows", () => {
    const problems = publishProblems(
      document({
        topics: [topic("a"), topic("draft", { title: { es: "", en: "" }, references: [] })],
        tools: { "ipv4-calculator": ["a"] },
      }),
    );
    expect(problems).toEqual([]);
  });
});

describe("changes", () => {
  test("counts edited, added and removed topics and reassigned tools", () => {
    const published = document();
    const draft = document({
      topics: [topic("a", { title: { es: "Otro", en: "Other" } }), topic("c")],
      tools: { "ipv4-calculator": ["a"], "hash-calculator": ["c"] },
    });
    // a edited, c added, b removed, two tools changed.
    expect(countChanges(published, draft)).toBe(5);
    expect(countChanges(published, published)).toBe(0);
  });

  test("a tool changes when a topic it shows is edited, not otherwise", () => {
    const published = document({ tools: { "ipv4-calculator": ["a"], "hash-calculator": ["b"] } });
    const draft = { ...published, topics: [topic("a"), topic("b", { body: { es: "x", en: "y" } })] };
    expect(toolChanged(published, draft, "ipv4-calculator")).toBe(false);
    expect(toolChanged(published, draft, "hash-calculator")).toBe(true);
  });
});
