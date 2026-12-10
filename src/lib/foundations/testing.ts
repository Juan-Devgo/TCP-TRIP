import { expect } from "bun:test";

import en from "@/config/locales/en/translation.json";
import es from "@/config/locales/es/translation.json";
import { foundationKeys, referenceUrl, type ToolFoundation } from "@/lib/foundations/contract";

/** Test-only: imported by each tool's `foundation.test.ts`, never by app code. */

const LOCALES = { en, es } as const;

/**
 * The section sign, escaped so the character itself never appears in the
 * source: the app writes "sección"/"section" in full, a sign a first-year
 * student does not read fluently.
 */
export const SECTION_SIGN = "\u00A7";

function lookup(resource: unknown, key: string): unknown {
  return key.split(".").reduce<unknown>((node, part) => {
    if (node && typeof node === "object" && part in node) {
      return (node as Record<string, unknown>)[part];
    }
    return undefined;
  }, resource);
}

/**
 * Every topic has a non-empty title and body in both locales, the text never
 * uses the section sign (see `SECTION_SIGN`), and
 * every reference links over HTTPS.
 */
export function expectFoundationComplete(foundation: ToolFoundation): void {
  for (const [locale, resource] of Object.entries(LOCALES)) {
    for (const key of foundationKeys(foundation)) {
      const value = lookup(resource, key);
      expect(typeof value, `${locale}: ${key}`).toBe("string");
      expect((value as string).trim().length, `${locale}: ${key}`).toBeGreaterThan(0);
      expect(value as string, `${locale}: ${key}`).not.toContain(SECTION_SIGN);
    }
  }

  for (const topic of foundation.topics) {
    for (const reference of topic.references) {
      expect(referenceUrl(reference)).toStartWith("https://");
    }
  }
}
