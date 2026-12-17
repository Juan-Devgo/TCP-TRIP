import { describe, expect, test } from "bun:test";

import seed from "./document.json";

import { TOOL_FOUNDATIONS_SEED } from "@/db/seeds/tool-foundations";
import { referenceUrl } from "@/lib/foundations/contract";
import { FOUNDATION_TOOLS } from "@/lib/foundations/tools";
import {
  publishProblems,
  SECTION_SIGN,
  sectionSignTopics,
} from "@/lib/foundations/validation";

/**
 * The content the app ships with is published as version 1 without an admin
 * looking at it first, so it has to pass everything publishing demands.
 */
describe("tool foundations seed", () => {
  test("is complete: every shown topic in both languages, with references", () => {
    expect(publishProblems(TOOL_FOUNDATIONS_SEED)).toEqual([]);
  });

  test("gives every tool at least one topic", () => {
    for (const { id } of FOUNDATION_TOOLS) {
      expect(TOOL_FOUNDATIONS_SEED.tools[id]?.length ?? 0).toBeGreaterThan(0);
    }
  });

  test("never writes the section sign", () => {
    expect(sectionSignTopics(TOOL_FOUNDATIONS_SEED)).toEqual([]);
    expect(JSON.stringify(seed)).not.toContain(SECTION_SIGN);
  });

  test("links every reference over HTTPS", () => {
    for (const topic of TOOL_FOUNDATIONS_SEED.topics) {
      for (const reference of topic.references) {
        expect(referenceUrl(reference)).toStartWith("https://");
      }
    }
  });

  test("writes a shared topic once", () => {
    const ids = TOOL_FOUNDATIONS_SEED.topics.map((topic) => topic.id);
    expect(new Set(ids).size).toBe(ids.length);
    const shown = Object.values(TOOL_FOUNDATIONS_SEED.tools).flat();
    expect(shown.length).toBeGreaterThan(ids.length);
  });
});
