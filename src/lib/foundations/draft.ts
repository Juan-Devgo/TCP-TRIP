/**
 * The edits the admin panel makes to a draft, as pure functions: each takes a
 * document and returns the next one, never mutating its input. The panel
 * applies one and sends the result; the server validates it whole.
 */

import type {
  FoundationDocument,
  FoundationTopic,
} from "@/lib/foundations/contract";
import { FOUNDATION_TOOLS, type FoundationToolId } from "@/lib/foundations/tools";

export type MoveDirection = -1 | 1;

/** A new, empty topic with a fresh id — what `Nuevo tema` starts from. */
export function blankTopic(id: string = crypto.randomUUID()): FoundationTopic {
  return {
    id,
    title: { es: "", en: "" },
    body: { es: "", en: "" },
    references: [],
  };
}

/** Adds the topic to the library, or replaces the one with the same id in place. */
export function upsertTopic(
  document: FoundationDocument,
  topic: FoundationTopic,
): FoundationDocument {
  const exists = document.topics.some((candidate) => candidate.id === topic.id);
  return {
    ...document,
    topics: exists
      ? document.topics.map((candidate) => (candidate.id === topic.id ? topic : candidate))
      : [...document.topics, topic],
  };
}

/** Takes the topic out of the library and out of every tool that showed it. */
export function removeTopic(document: FoundationDocument, topicId: string): FoundationDocument {
  const tools: FoundationDocument["tools"] = {};
  for (const [tool, ids] of Object.entries(document.tools) as [FoundationToolId, string[]][]) {
    tools[tool] = ids.filter((id) => id !== topicId);
  }

  return {
    ...document,
    topics: document.topics.filter((topic) => topic.id !== topicId),
    tools,
  };
}

/** Shows the topic in the tool, last. Already shown: unchanged. */
export function assignTopic(
  document: FoundationDocument,
  tool: FoundationToolId,
  topicId: string,
): FoundationDocument {
  const current = document.tools[tool] ?? [];
  if (current.includes(topicId)) return document;
  return { ...document, tools: { ...document.tools, [tool]: [...current, topicId] } };
}

/** Stops showing the topic in the tool. The topic stays in the library. */
export function unassignTopic(
  document: FoundationDocument,
  tool: FoundationToolId,
  topicId: string,
): FoundationDocument {
  const current = document.tools[tool] ?? [];
  return {
    ...document,
    tools: { ...document.tools, [tool]: current.filter((id) => id !== topicId) },
  };
}

/** Swaps the topic with its neighbour in the tool. At either end: unchanged. */
export function moveTopic(
  document: FoundationDocument,
  tool: FoundationToolId,
  topicId: string,
  direction: MoveDirection,
): FoundationDocument {
  const current = [...(document.tools[tool] ?? [])];
  const from = current.indexOf(topicId);
  const to = from + direction;
  if (from === -1 || to < 0 || to >= current.length) return document;

  [current[from], current[to]] = [current[to] as string, current[from] as string];
  return { ...document, tools: { ...document.tools, [tool]: current } };
}

/** The tools that show a topic, in the order of `FOUNDATION_TOOLS`. */
export function toolsUsing(document: FoundationDocument, topicId: string): FoundationToolId[] {
  return FOUNDATION_TOOLS.map((tool) => tool.id).filter((tool) =>
    (document.tools[tool] ?? []).includes(topicId),
  );
}
