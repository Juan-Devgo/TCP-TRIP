import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { CircleAlert, Plus, Search, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/features/admin-foundations/components/ConfirmDialog";
import { TopicEditor } from "@/features/admin-foundations/components/TopicEditor";
import { toolName, topicTitle } from "@/features/admin-foundations/lib/labels";
import {
  FOUNDATION_LANGUAGES,
  MAX_FOUNDATION_TOPICS,
  type FoundationDocument,
  type FoundationLanguage,
  type FoundationTopic,
} from "@/lib/foundations/contract";
import { blankTopic, removeTopic, toolsUsing, upsertTopic } from "@/lib/foundations/draft";
import { topicProblems } from "@/lib/foundations/validation";

/**
 * The topic library: every topic once, however many tools show it. Editing a
 * shared topic here corrects it in all of them; deleting one asks first and
 * names the tools that lose it.
 */
export function TopicsPanel({
  draft,
  language,
  busy,
  commit,
  editing,
  onEditing,
}: {
  draft: FoundationDocument;
  language: FoundationLanguage;
  busy: boolean;
  commit: (next: FoundationDocument, errorKey: string) => Promise<boolean>;
  /** The topic open in the editor — lifted so the tools panel can open one here. */
  editing: string | null;
  onEditing: (topicId: string | null) => void;
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState<FoundationTopic | null>(null);
  const [deleting, setDeleting] = useState<FoundationTopic | null>(null);
  const editingRef = useRef<HTMLElement | null>(null);

  // Opened from the tools panel: bring the editor into view.
  useEffect(() => {
    if (editing) editingRef.current?.scrollIntoView({ block: "start" });
  }, [editing]);

  const needle = query.trim().toLowerCase();
  const visible = draft.topics.filter(
    (topic) =>
      needle === "" ||
      topic.id === editing ||
      FOUNDATION_LANGUAGES.some((candidate) =>
        topic.title[candidate].toLowerCase().includes(needle),
      ),
  );

  async function save(topic: FoundationTopic): Promise<boolean> {
    const saved = await commit(upsertTopic(draft, topic), "admin.foundations.errors.save");
    if (saved) {
      setCreating(null);
      onEditing(null);
    }
    return saved;
  }

  const deletingTools = deleting ? toolsUsing(draft, deleting.id) : [];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            className="pl-8"
            value={query}
            placeholder={t("admin.foundations.topics.search")}
            aria-label={t("admin.foundations.topics.search")}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <Button
          disabled={busy || creating !== null || draft.topics.length >= MAX_FOUNDATION_TOPICS}
          onClick={() => {
            onEditing(null);
            setCreating(blankTopic());
          }}
        >
          <Plus />
          {t("admin.foundations.topics.new")}
        </Button>
      </div>

      {creating && (
        <article className="flex flex-col gap-3 rounded-md border border-primary px-3 py-3">
          <h3 className="m-0 text-base">{t("admin.foundations.topics.newTitle")}</h3>
          <TopicEditor
            topic={creating}
            busy={busy}
            onSave={save}
            onCancel={() => setCreating(null)}
          />
        </article>
      )}

      {visible.length === 0 && (
        <p className="m-0 text-sm text-muted-foreground">
          {t(needle === "" ? "admin.foundations.topics.empty" : "admin.foundations.topics.noMatch")}
        </p>
      )}

      {visible.map((topic) => {
        const tools = toolsUsing(draft, topic.id);
        const problems = topicProblems(topic);
        const isEditing = editing === topic.id;

        return (
          <article
            key={topic.id}
            ref={isEditing ? editingRef : undefined}
            className="flex scroll-mt-6 flex-col gap-3 rounded-md border border-border px-3 py-3"
          >
            <header className="flex flex-wrap items-center gap-2">
              <h3 className="m-0 min-w-0 flex-1 truncate text-base">
                {topicTitle(topic, language, t)}
              </h3>
              {problems.length > 0 && (
                <span
                  className="flex items-center gap-1 text-xs text-destructive"
                  title={t("admin.foundations.topics.incompleteHint")}
                >
                  <CircleAlert className="size-3.5" />
                  {t("admin.foundations.topics.incomplete")}
                </span>
              )}
              {tools.length === 0 && (
                <Badge variant="outline">{t("admin.foundations.topics.unassigned")}</Badge>
              )}
            </header>

            {tools.length > 0 && (
              <p className="m-0 text-xs text-muted-foreground">
                {t("admin.foundations.topics.usedIn", {
                  tools: tools.map((tool) => toolName(tool, t)).join(", "),
                })}
              </p>
            )}

            {isEditing ? (
              <TopicEditor
                topic={topic}
                busy={busy}
                onSave={save}
                onCancel={() => onEditing(null)}
              />
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    setCreating(null);
                    onEditing(topic.id);
                  }}
                >
                  {t("admin.foundations.topics.edit")}
                </Button>
                <span className="text-xs text-muted-foreground">
                  {t("admin.foundations.topics.references", { count: topic.references.length })}
                </span>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  className="ml-auto text-destructive"
                  disabled={busy}
                  aria-label={t("admin.foundations.topics.delete")}
                  title={t("admin.foundations.topics.delete")}
                  onClick={() => setDeleting(topic)}
                >
                  <Trash2 />
                </Button>
              </div>
            )}
          </article>
        );
      })}

      <ConfirmDialog
        open={deleting !== null}
        title={t("admin.foundations.topics.deleteTitle", {
          topic: deleting ? topicTitle(deleting, language, t) : "",
        })}
        description={
          deletingTools.length > 0
            ? t("admin.foundations.topics.deleteUsed", {
                count: deletingTools.length,
                tools: deletingTools.map((tool) => toolName(tool, t)).join(", "),
              })
            : t("admin.foundations.topics.deleteUnused")
        }
        confirmLabel={t("admin.foundations.topics.delete")}
        busy={busy}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          void commit(removeTopic(draft, deleting.id), "admin.foundations.errors.delete").then(
            (saved) => {
              if (!saved) return;
              if (editing === deleting.id) onEditing(null);
              setDeleting(null);
            },
          );
        }}
      />
    </div>
  );
}
