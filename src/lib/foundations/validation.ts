/**
 * The rules a foundation document obeys, shared by the admin panel (which
 * checks before sending) and the server (which decides). Two levels:
 *
 * - **To be stored at all** (`parseFoundationDocument`, `sectionSignTopics`):
 *   the shape, the caps, references that can build a link, and no section
 *   sign anywhere. A draft may still be incomplete.
 * - **To be published** (`publishProblems`): every topic a tool shows has its
 *   title and body in both languages and cites at least one reference. A topic
 *   in the library that no tool shows is not checked — nobody reads it yet.
 */

import {
  FOUNDATION_LANGUAGES,
  FOUNDATION_SCHEMA_VERSION,
  MAX_FOUNDATION_TOPICS,
  MAX_REFERENCE_TITLE_LENGTH,
  MAX_REFERENCE_URL_LENGTH,
  MAX_REFERENCES_PER_TOPIC,
  MAX_RFC_NUMBER,
  MAX_RFC_PAGE,
  MAX_TOPIC_BODY_LENGTH,
  MAX_TOPIC_TITLE_LENGTH,
  MAX_TOPICS_PER_TOOL,
  topicsForTool,
  type FoundationDocument,
  type FoundationLanguage,
  type FoundationReference,
  type FoundationTopic,
  type LocalizedText,
} from "@/lib/foundations/contract";
import {
  FOUNDATION_TOOLS,
  isFoundationToolId,
  type FoundationToolId,
} from "@/lib/foundations/tools";

/**
 * The section sign, escaped so the character itself never appears in the
 * source: the app writes "sección"/"section" in full, a sign a first-year
 * student does not read fluently.
 */
export const SECTION_SIGN = "\u00A7";

/** `3.1`, `3.2.1.3`. */
const SECTION_PATTERN = /^\d+(\.\d+)*$/;
/** `B`, `A.1`. */
const APPENDIX_PATTERN = /^[A-Z](\.\d+)*$/;
/** Topic ids: the seed's `ipv4Calculator.mask`, or a UUID. */
const TOPIC_ID_PATTERN = /^[A-Za-z0-9._-]{1,80}$/;

export type ParseResult =
  | { ok: true; document: FoundationDocument }
  | { ok: false; problem: string };

type Obj = Record<string, unknown>;

function isObj(value: unknown): value is Obj {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

class Invalid extends Error {}

function invalid(problem: string): never {
  throw new Invalid(problem);
}

function text(value: unknown, max: number, where: string): string {
  if (typeof value !== "string") invalid(`${where} must be a string`);
  if (value.length > max) invalid(`${where} is longer than ${max} characters`);
  return value;
}

function localized(value: unknown, max: number, where: string): LocalizedText {
  if (!isObj(value)) invalid(`${where} must be an object with es and en`);
  return {
    es: text(value["es"], max, `${where}.es`),
    en: text(value["en"], max, `${where}.en`),
  };
}

function positiveInt(value: unknown, max: number, where: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > max) {
    invalid(`${where} must be an integer between 1 and ${max}`);
  }
  return value;
}

/** The reasons a single reference cannot build a link, or `null` when it can. */
export function referenceProblem(reference: FoundationReference): string | null {
  try {
    parseReference(reference, "reference");
    return null;
  } catch (error) {
    if (error instanceof Invalid) return error.message;
    throw error;
  }
}

function parseReference(value: unknown, where: string): FoundationReference {
  if (!isObj(value)) invalid(`${where} must be an object`);

  const title = text(value["title"], MAX_REFERENCE_TITLE_LENGTH, `${where}.title`).trim();
  if (title === "") invalid(`${where}.title is required`);

  if (value["kind"] === "document") {
    const url = text(value["url"], MAX_REFERENCE_URL_LENGTH, `${where}.url`).trim();
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      invalid(`${where}.url is not a URL`);
    }
    if (parsed.protocol !== "https:") invalid(`${where}.url must use https`);
    return { kind: "document", title, url };
  }

  if (value["kind"] !== "rfc") invalid(`${where}.kind must be "rfc" or "document"`);

  const number = positiveInt(value["rfc"], MAX_RFC_NUMBER, `${where}.rfc`);
  const page =
    value["page"] === undefined || value["page"] === null
      ? undefined
      : positiveInt(value["page"], MAX_RFC_PAGE, `${where}.page`);
  const section = optionalString(value["section"]);
  const appendix = optionalString(value["appendix"]);

  if (section !== undefined && appendix !== undefined) {
    invalid(`${where} cites a section and an appendix: pick one`);
  }
  if (section !== undefined && !SECTION_PATTERN.test(section)) {
    invalid(`${where}.section must look like 3.1`);
  }
  if (appendix !== undefined && !APPENDIX_PATTERN.test(appendix)) {
    invalid(`${where}.appendix must look like B or A.1`);
  }

  const base = { kind: "rfc" as const, rfc: number, title };
  const located =
    section !== undefined
      ? { ...base, section }
      : appendix !== undefined
        ? { ...base, appendix }
        : base;
  return page === undefined ? located : { ...located, page };
}

function optionalString(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string") invalid("a locator must be a string");
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

function parseTopic(value: unknown, where: string): FoundationTopic {
  if (!isObj(value)) invalid(`${where} must be an object`);

  const id = value["id"];
  if (typeof id !== "string" || !TOPIC_ID_PATTERN.test(id)) invalid(`${where}.id is not valid`);

  const references = value["references"];
  if (!Array.isArray(references)) invalid(`${where}.references must be a list`);
  if (references.length > MAX_REFERENCES_PER_TOPIC) {
    invalid(`${where} has more than ${MAX_REFERENCES_PER_TOPIC} references`);
  }

  return {
    id,
    title: localized(value["title"], MAX_TOPIC_TITLE_LENGTH, `${where}.title`),
    body: localized(value["body"], MAX_TOPIC_BODY_LENGTH, `${where}.body`),
    references: references.map((reference, index) =>
      parseReference(reference, `${where}.references[${index}]`),
    ),
  };
}

/**
 * A stored or submitted document, rebuilt field by field: unknown keys are
 * dropped, so nothing the client adds survives into the database.
 */
export function parseFoundationDocument(value: unknown): ParseResult {
  try {
    if (!isObj(value)) invalid("the document must be an object");
    if (value["schemaVersion"] !== FOUNDATION_SCHEMA_VERSION) {
      invalid(`schemaVersion must be ${FOUNDATION_SCHEMA_VERSION}`);
    }

    const rawTopics = value["topics"];
    if (!Array.isArray(rawTopics)) invalid("topics must be a list");
    if (rawTopics.length > MAX_FOUNDATION_TOPICS) {
      invalid(`there are more than ${MAX_FOUNDATION_TOPICS} topics`);
    }

    const topics = rawTopics.map((topic, index) => parseTopic(topic, `topics[${index}]`));
    const ids = new Set<string>();
    for (const topic of topics) {
      if (ids.has(topic.id)) invalid(`topic id ${topic.id} is repeated`);
      ids.add(topic.id);
    }

    const rawTools = value["tools"];
    if (!isObj(rawTools)) invalid("tools must be an object");

    const tools: FoundationDocument["tools"] = {};
    for (const [tool, assigned] of Object.entries(rawTools)) {
      if (!isFoundationToolId(tool)) invalid(`unknown tool ${tool}`);
      if (!Array.isArray(assigned)) invalid(`tools.${tool} must be a list`);
      if (assigned.length > MAX_TOPICS_PER_TOOL) {
        invalid(`tools.${tool} has more than ${MAX_TOPICS_PER_TOOL} topics`);
      }

      const seen = new Set<string>();
      for (const id of assigned) {
        if (typeof id !== "string" || !ids.has(id)) invalid(`tools.${tool} names an unknown topic`);
        if (seen.has(id)) invalid(`tools.${tool} shows topic ${id} twice`);
        seen.add(id);
      }
      tools[tool] = assigned as string[];
    }

    return {
      ok: true,
      document: { schemaVersion: FOUNDATION_SCHEMA_VERSION, topics, tools },
    };
  } catch (error) {
    if (error instanceof Invalid) return { ok: false, problem: error.message };
    throw error;
  }
}

/** Whether any text of the topic (title, body, a reference) carries the section sign. */
export function topicHasSectionSign(topic: FoundationTopic): boolean {
  const texts = [
    ...FOUNDATION_LANGUAGES.flatMap((language) => [topic.title[language], topic.body[language]]),
    ...topic.references.map((reference) => reference.title),
  ];
  return texts.some((value) => value.includes(SECTION_SIGN));
}

/** The topics that write the section sign somewhere. Saving them is refused. */
export function sectionSignTopics(document: FoundationDocument): string[] {
  return document.topics.filter(topicHasSectionSign).map((topic) => topic.id);
}

/* ------------------------------------------------------------- publishing */

export type PublishProblem =
  | { topicId: string; kind: "title" | "body"; language: FoundationLanguage }
  | { topicId: string; kind: "references" };

/** The topics a tool shows, deduplicated across tools. */
export function assignedTopicIds(document: FoundationDocument): Set<string> {
  return new Set(Object.values(document.tools).flat());
}

/** What still stops this document from being published, per topic. Empty means it can be. */
export function topicProblems(topic: FoundationTopic): PublishProblem[] {
  const problems: PublishProblem[] = [];

  for (const language of FOUNDATION_LANGUAGES) {
    if (topic.title[language].trim() === "") {
      problems.push({ topicId: topic.id, kind: "title", language });
    }
    if (topic.body[language].trim() === "") {
      problems.push({ topicId: topic.id, kind: "body", language });
    }
  }
  if (topic.references.length === 0) problems.push({ topicId: topic.id, kind: "references" });

  return problems;
}

/** Every problem of every topic some tool shows. */
export function publishProblems(document: FoundationDocument): PublishProblem[] {
  const assigned = assignedTopicIds(document);
  return document.topics
    .filter((topic) => assigned.has(topic.id))
    .flatMap(topicProblems);
}

/* ---------------------------------------------------------------- changes */

/** Whether what a tool shows differs between two documents (order, content or references). */
export function toolChanged(
  before: FoundationDocument | null,
  after: FoundationDocument,
  tool: FoundationToolId,
): boolean {
  const previous = before ? topicsForTool(before, tool) : [];
  return JSON.stringify(previous) !== JSON.stringify(topicsForTool(after, tool));
}

/**
 * How many things a draft changes against what is published: each topic
 * added, removed or edited, and each tool whose list of topics changed.
 * It is what discarding the draft would lose.
 */
export function countChanges(
  published: FoundationDocument | null,
  draft: FoundationDocument,
): number {
  const before = new Map((published?.topics ?? []).map((topic) => [topic.id, topic]));
  const after = new Map(draft.topics.map((topic) => [topic.id, topic]));

  let changes = 0;
  for (const [id, topic] of after) {
    const previous = before.get(id);
    if (!previous || JSON.stringify(previous) !== JSON.stringify(topic)) changes += 1;
  }
  for (const id of before.keys()) {
    if (!after.has(id)) changes += 1;
  }
  for (const { id } of FOUNDATION_TOOLS) {
    const was = published?.tools[id] ?? [];
    const is = draft.tools[id] ?? [];
    if (JSON.stringify(was) !== JSON.stringify(is)) changes += 1;
  }

  return changes;
}
