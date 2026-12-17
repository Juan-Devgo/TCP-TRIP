import { describe, expect, test } from "bun:test";

import en from "@/config/locales/en/translation.json";
import es from "@/config/locales/es/translation.json";
import {
  documentRef,
  foundationLanguage,
  referenceUrl,
  rfc,
  topicsForTool,
  type FoundationDocument,
} from "@/lib/foundations/contract";
import { SECTION_SIGN } from "@/lib/foundations/validation";

describe("referenceUrl", () => {
  test("links an RFC section to its anchor", () => {
    expect(referenceUrl(rfc(791, "Internet Protocol", { section: "3.1" }))).toBe(
      "https://www.rfc-editor.org/rfc/rfc791#section-3.1",
    );
  });

  test("links an appendix to its anchor", () => {
    expect(referenceUrl(rfc(4632, "CIDR", { appendix: "A" }))).toBe(
      "https://www.rfc-editor.org/rfc/rfc4632#appendix-A",
    );
  });

  test("a page wins over the section when the section has no anchor", () => {
    expect(
      referenceUrl(rfc(791, "Internet Protocol", { appendix: "B", page: 39 })),
    ).toBe("https://www.rfc-editor.org/rfc/rfc791#page-39");
  });

  test("a whole RFC links to its start", () => {
    expect(referenceUrl(rfc(950, "Internet Standard Subnetting Procedure"))).toBe(
      "https://www.rfc-editor.org/rfc/rfc950",
    );
  });

  test("any other document keeps its own URL", () => {
    expect(referenceUrl(documentRef("FIPS 180-4", "https://csrc.nist.gov/x"))).toBe(
      "https://csrc.nist.gov/x",
    );
  });
});

describe("topicsForTool", () => {
  const topic = (id: string) => ({
    id,
    title: { es: id, en: id },
    body: { es: id, en: id },
    references: [rfc(791, "Internet Protocol")],
  });

  test("resolves a tool's topics in its own order", () => {
    const document: FoundationDocument = {
      schemaVersion: 1,
      topics: [topic("a"), topic("b"), topic("c")],
      tools: { "ipv4-calculator": ["c", "a"] },
    };
    expect(topicsForTool(document, "ipv4-calculator").map((t) => t.id)).toEqual(["c", "a"]);
    expect(topicsForTool(document, "hash-calculator")).toEqual([]);
  });
});

describe("foundationLanguage", () => {
  test("reads Spanish for any es variant and English otherwise", () => {
    expect(foundationLanguage("es")).toBe("es");
    expect(foundationLanguage("es-CO")).toBe("es");
    expect(foundationLanguage("en")).toBe("en");
    expect(foundationLanguage("fr")).toBe("en");
    expect(foundationLanguage(undefined)).toBe("en");
  });
});

describe("locale files", () => {
  test("never use the section sign", () => {
    expect(JSON.stringify(en)).not.toContain(SECTION_SIGN);
    expect(JSON.stringify(es)).not.toContain(SECTION_SIGN);
  });
});
