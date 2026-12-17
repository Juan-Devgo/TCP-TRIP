import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, ChevronUp, CircleAlert, Eye, Pencil, Plus, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toolName, topicTitle } from "@/features/admin-foundations/lib/labels";
import {
  MAX_TOPICS_PER_TOOL,
  topicsForTool,
  type FoundationDocument,
  type FoundationLanguage,
} from "@/lib/foundations/contract";
import { assignTopic, moveTopic, unassignTopic } from "@/lib/foundations/draft";
import { FOUNDATION_TOOLS, type FoundationToolId } from "@/lib/foundations/tools";
import { toolChanged, topicProblems } from "@/lib/foundations/validation";

/**
 * Every tool of the app and the topics it shows, in order. Each gesture —
 * add, remove, reorder — is saved to the draft at once; students keep
 * reading the published version until the admin publishes.
 */
export function ToolsPanel({
  draft,
  published,
  language,
  busy,
  commit,
  onPreview,
  onEditTopic,
}: {
  draft: FoundationDocument;
  published: FoundationDocument | null;
  language: FoundationLanguage;
  busy: boolean;
  commit: (next: FoundationDocument, errorKey: string) => Promise<boolean>;
  onPreview: (tool: FoundationToolId) => void;
  onEditTopic: (topicId: string) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<FoundationToolId | null>(null);

  return (
    <div className="flex flex-col gap-3">
      {FOUNDATION_TOOLS.map(({ id: tool }) => {
        const publishedCount = published ? topicsForTool(published, tool).length : 0;
        const changed = toolChanged(published, draft, tool);
        const isOpen = open === tool;

        return (
          <article
            key={tool}
            className="flex flex-col gap-3 rounded-md border border-border px-3 py-3"
          >
            <header className="flex flex-wrap items-center gap-2">
              <h3 className="m-0 min-w-0 flex-1 truncate text-base">{toolName(tool, t)}</h3>
              {publishedCount === 0 ? (
                <Badge variant="destructive">{t("admin.foundations.tools.none")}</Badge>
              ) : (
                <span className="text-xs text-muted-foreground">
                  {t("admin.foundations.tools.published", { count: publishedCount })}
                </span>
              )}
              {changed && (
                <Badge variant="secondary">{t("admin.foundations.tools.changed")}</Badge>
              )}
            </header>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : tool)}
              >
                {t(isOpen ? "admin.foundations.tools.hide" : "admin.foundations.tools.show")}
              </Button>
              <Button size="sm" variant="outline" onClick={() => onPreview(tool)}>
                <Eye />
                {t("admin.foundations.preview.open")}
              </Button>
            </div>

            {isOpen && (
              <ToolTopics
                tool={tool}
                draft={draft}
                language={language}
                busy={busy}
                commit={commit}
                onEditTopic={onEditTopic}
              />
            )}
          </article>
        );
      })}
    </div>
  );
}

function ToolTopics({
  tool,
  draft,
  language,
  busy,
  commit,
  onEditTopic,
}: {
  tool: FoundationToolId;
  draft: FoundationDocument;
  language: FoundationLanguage;
  busy: boolean;
  commit: (next: FoundationDocument, errorKey: string) => Promise<boolean>;
  onEditTopic: (topicId: string) => void;
}) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState("");
  const topics = topicsForTool(draft, tool);
  const assigned = new Set(topics.map((topic) => topic.id));
  const candidates = draft.topics.filter((topic) => !assigned.has(topic.id));
  const full = topics.length >= MAX_TOPICS_PER_TOOL;

  return (
    <div className="flex flex-col gap-3">
      {topics.length === 0 ? (
        <p className="m-0 text-xs text-muted-foreground">{t("admin.foundations.tools.empty")}</p>
      ) : (
        <ol className="m-0 flex list-none flex-col gap-1 p-0">
          {topics.map((topic, index) => {
            const incomplete = topicProblems(topic).length > 0;

            return (
              <li
                key={topic.id}
                className="m-0 flex flex-wrap items-center gap-2 rounded-md border border-border px-2 py-1.5"
              >
                <span className="w-5 text-right font-mono text-xs text-muted-foreground">
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm">
                  {topicTitle(topic, language, t)}
                </span>
                {incomplete && (
                  <span
                    className="flex items-center gap-1 text-xs text-destructive"
                    title={t("admin.foundations.topics.incompleteHint")}
                  >
                    <CircleAlert className="size-3.5" />
                    {t("admin.foundations.topics.incomplete")}
                  </span>
                )}

                <Button
                  size="icon-sm"
                  variant="ghost"
                  disabled={busy || index === 0}
                  aria-label={t("admin.foundations.moveUp")}
                  title={t("admin.foundations.moveUp")}
                  onClick={() =>
                    void commit(moveTopic(draft, tool, topic.id, -1), "admin.foundations.errors.move")
                  }
                >
                  <ChevronUp />
                </Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  disabled={busy || index === topics.length - 1}
                  aria-label={t("admin.foundations.moveDown")}
                  title={t("admin.foundations.moveDown")}
                  onClick={() =>
                    void commit(moveTopic(draft, tool, topic.id, 1), "admin.foundations.errors.move")
                  }
                >
                  <ChevronDown />
                </Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={t("admin.foundations.tools.edit")}
                  title={t("admin.foundations.tools.edit")}
                  onClick={() => onEditTopic(topic.id)}
                >
                  <Pencil />
                </Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  className="text-destructive"
                  disabled={busy}
                  aria-label={t("admin.foundations.tools.unassign")}
                  title={t("admin.foundations.tools.unassign")}
                  onClick={() =>
                    void commit(
                      unassignTopic(draft, tool, topic.id),
                      "admin.foundations.errors.assign",
                    )
                  }
                >
                  <X />
                </Button>
              </li>
            );
          })}
        </ol>
      )}

      {candidates.length > 0 && !full && (
        <div className="flex flex-wrap items-end gap-2">
          <Field className="min-w-56 flex-1">
            <FieldLabel htmlFor={`assign-${tool}`}>{t("admin.foundations.tools.add")}</FieldLabel>
            <Select
              items={candidates.map((topic) => ({
                value: topic.id,
                label: topicTitle(topic, language, t),
              }))}
              value={picked}
              onValueChange={(next) => setPicked(String(next))}
            >
              <SelectTrigger id={`assign-${tool}`} className="w-full">
                <SelectValue placeholder={t("admin.foundations.tools.pick")} />
              </SelectTrigger>
              <SelectContent>
                {candidates.map((topic) => (
                  <SelectItem key={topic.id} value={topic.id}>
                    {topicTitle(topic, language, t)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Button
            variant="outline"
            disabled={busy || picked === ""}
            onClick={() =>
              void commit(assignTopic(draft, tool, picked), "admin.foundations.errors.assign").then(
                (saved) => saved && setPicked(""),
              )
            }
          >
            <Plus />
            {t("admin.foundations.tools.addButton")}
          </Button>
        </div>
      )}

      {full && (
        <p className="m-0 text-xs text-muted-foreground">
          {t("admin.foundations.tools.full", { max: MAX_TOPICS_PER_TOOL })}
        </p>
      )}
    </div>
  );
}
