import type { TFunction } from "i18next";

import { findNavItem } from "@/config/navigation";
import type { FoundationLanguage, FoundationTopic } from "@/lib/foundations/contract";
import { FOUNDATION_TOOLS, type FoundationToolId } from "@/lib/foundations/tools";

/** A tool's name as the sidebar shows it, so the panel and the menu never disagree. */
export function toolName(tool: FoundationToolId, t: TFunction): string {
  const path = FOUNDATION_TOOLS.find((candidate) => candidate.id === tool)?.path;
  const item = path ? findNavItem(path) : undefined;
  return item ? t(item.titleKey) : tool;
}

/**
 * A topic's title in the admin's language, falling back to the other one and
 * then to a placeholder: a topic is still being written while it has none.
 */
export function topicTitle(
  topic: FoundationTopic,
  language: FoundationLanguage,
  t: TFunction,
): string {
  const other: FoundationLanguage = language === "es" ? "en" : "es";
  return (
    topic.title[language].trim() ||
    topic.title[other].trim() ||
    t("admin.foundations.untitled")
  );
}
