import { describe, expect, test } from "bun:test";

import type { FoundationDocument } from "@/lib/foundations/contract";
import {
  assignTopic,
  blankTopic,
  moveTopic,
  removeTopic,
  toolsUsing,
  unassignTopic,
  upsertTopic,
} from "@/lib/foundations/draft";

const base: FoundationDocument = {
  schemaVersion: 1,
  topics: [blankTopic("a"), blankTopic("b"), blankTopic("c")],
  tools: {
    "protocol-builder": ["a", "b"],
    "header-encoder": ["b", "c"],
  },
};

describe("draft edits", () => {
  test("upsert replaces in place or appends", () => {
    const edited = upsertTopic(base, { ...blankTopic("b"), title: { es: "B", en: "B" } });
    expect(edited.topics.map((topic) => topic.id)).toEqual(["a", "b", "c"]);
    expect(edited.topics[1]?.title.es).toBe("B");

    expect(upsertTopic(base, blankTopic("d")).topics.map((topic) => topic.id)).toEqual([
      "a",
      "b",
      "c",
      "d",
    ]);
  });

  test("removing a shared topic takes it out of every tool", () => {
    const removed = removeTopic(base, "b");
    expect(removed.topics.map((topic) => topic.id)).toEqual(["a", "c"]);
    expect(removed.tools).toEqual({ "protocol-builder": ["a"], "header-encoder": ["c"] });
  });

  test("assign appends once; unassign keeps the topic in the library", () => {
    expect(assignTopic(base, "header-encoder", "a").tools["header-encoder"]).toEqual(["b", "c", "a"]);
    expect(assignTopic(base, "header-encoder", "b")).toBe(base);

    const unassigned = unassignTopic(base, "protocol-builder", "a");
    expect(unassigned.tools["protocol-builder"]).toEqual(["b"]);
    expect(unassigned.topics).toHaveLength(3);
  });

  test("move swaps with the neighbour and stops at the ends", () => {
    expect(moveTopic(base, "header-encoder", "c", -1).tools["header-encoder"]).toEqual(["c", "b"]);
    expect(moveTopic(base, "header-encoder", "b", -1)).toBe(base);
    expect(moveTopic(base, "header-encoder", "c", 1)).toBe(base);
  });

  test("never mutates its input", () => {
    const snapshot = JSON.stringify(base);
    removeTopic(base, "a");
    moveTopic(base, "protocol-builder", "a", 1);
    assignTopic(base, "hash-calculator", "a");
    expect(JSON.stringify(base)).toBe(snapshot);
  });

  test("toolsUsing follows the registry order", () => {
    expect(toolsUsing(base, "b")).toEqual(["protocol-builder", "header-encoder"]);
    expect(toolsUsing(base, "z")).toEqual([]);
  });
});
