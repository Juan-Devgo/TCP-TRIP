import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Send, Undo2 } from "lucide-react";

import { AdminGate } from "@/components/common/RoleGate";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { ConfirmDialog } from "@/features/admin-foundations/components/ConfirmDialog";
import { HISTORY_KEY, HistoryPanel } from "@/features/admin-foundations/components/HistoryPanel";
import {
  PreviewDialog,
  type PreviewSource,
} from "@/features/admin-foundations/components/PreviewDialog";
import {
  PublishIssuesDialog,
  type PublishIssues,
} from "@/features/admin-foundations/components/PublishIssuesDialog";
import { ToolsPanel } from "@/features/admin-foundations/components/ToolsPanel";
import { TopicsPanel } from "@/features/admin-foundations/components/TopicsPanel";
import {
  foundationLanguage,
  type FoundationDocument,
  type FoundationDraft,
  type FoundationVersion,
  type LinkIssue,
} from "@/lib/foundations/contract";
import { FOUNDATION_TOOLS } from "@/lib/foundations/tools";
import { countChanges, publishProblems, type PublishProblem } from "@/lib/foundations/validation";
import { ApiError } from "@/services/client";
import {
  discardFoundationDraft,
  getFoundationAdminView,
  publishFoundations,
  refreshToolFoundations,
  revertFoundations,
  saveFoundationDraft,
} from "@/services/foundations";

type State =
  | { status: "loading" }
  | { status: "ready"; draft: FoundationDraft; published: FoundationVersion | null }
  | { status: "forbidden" }
  | { status: "error" };

const VIEWS = ["tools", "topics", "history"] as const;
type View = (typeof VIEWS)[number];

export function FoundationManager() {
  return (
    <AdminGate>
      <FoundationAdmin />
    </AdminGate>
  );
}

/**
 * The administrator's panel for the theoretical foundation every tool shows
 * below itself.
 *
 * Everything here edits **one shared draft**, saved on the server at every
 * gesture; students keep reading the latest published version until
 * `Publicar` freezes the draft as the next one — after the server checks that
 * every topic a tool shows is complete in both languages and that every link
 * opens where it says. Each version stays in the history, and reverting
 * publishes an old one again.
 *
 * Three views over the same draft: the tools (which topics each shows, in
 * what order), the topic library (the text and references, written once even
 * when several tools share a topic) and the history.
 */
function FoundationAdmin() {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const language = foundationLanguage(i18n.resolvedLanguage ?? i18n.language);

  const [state, setState] = useState<State>({ status: "loading" });
  const [view, setView] = useState<View>("tools");
  const [busy, setBusy] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewSource | null>(null);
  const [issues, setIssues] = useState<PublishIssues | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const load = useCallback(async () => {
    try {
      const loaded = await getFoundationAdminView();
      setState({ status: "ready", draft: loaded.draft, published: loaded.published });
    } catch (error) {
      if (error instanceof ApiError && error.isForbidden) {
        setState({ status: "forbidden" });
        return;
      }
      console.error("Could not load the foundations", error);
      setState({ status: "error" });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /**
   * Shows why a request failed. A stale draft — another admin saved in the
   * meantime — reloads instead of overwriting their work.
   */
  function report(titleKey: string, error: unknown) {
    console.error(titleKey, error);
    let description = "admin.foundations.errors.generic";

    if (error instanceof ApiError) {
      if (error.isForbidden) description = "admin.foundations.forbidden";
      else if (error.code === "draft_stale") description = "admin.foundations.errors.stale";
      else if (error.code === "section_sign") description = "admin.foundations.editor.sectionSign";
      else if (error.code === "invalid_document") description = "admin.foundations.errors.invalid";
      else if (error.isNotFound) description = "admin.foundations.errors.missing";
    }

    toast.add({ title: t(titleKey), type: "error", description: t(description) });
    if (error instanceof ApiError && error.code === "draft_stale") void load();
  }

  const ready = state.status === "ready" ? state : null;

  /** Saves the next draft document over the revision in hand. */
  async function commit(next: FoundationDocument, errorKey: string): Promise<boolean> {
    if (!ready) return false;
    setBusy(true);
    try {
      const saved = await saveFoundationDraft(ready.draft.revision, next);
      setState({ status: "ready", draft: saved, published: ready.published });
      return true;
    } catch (error) {
      report(errorKey, error);
      return false;
    } finally {
      setBusy(false);
    }
  }

  /** After a publication or a revert: this panel, the history and every open tool. */
  async function afterPublishing(version: number, messageKey: string) {
    toast.add({
      title: t("admin.foundations.publish.done"),
      type: "success",
      description: t(messageKey, { version }),
    });
    await load();
    await queryClient.invalidateQueries({ queryKey: HISTORY_KEY });
    await refreshToolFoundations(queryClient);
  }

  async function publish(acceptUnverified: boolean) {
    if (!ready) return;

    // Checked here too, so an incomplete topic is named without a round trip.
    const problems = publishProblems(ready.draft.document);
    if (problems.length > 0) {
      setIssues({ kind: "incomplete", problems });
      return;
    }

    setPublishing(true);
    try {
      const version = await publishFoundations(ready.draft.revision, acceptUnverified);
      setIssues(null);
      await afterPublishing(version.version, "admin.foundations.publish.published");
    } catch (error) {
      const found = error instanceof ApiError ? publishIssues(error) : null;
      if (found) setIssues(found);
      else {
        setIssues(null);
        report("admin.foundations.errors.publish", error);
      }
    } finally {
      setPublishing(false);
    }
  }

  async function discard() {
    if (!ready) return;
    setBusy(true);
    try {
      const draft = await discardFoundationDraft(ready.draft.revision);
      setState({ status: "ready", draft, published: ready.published });
      setEditing(null);
      setConfirmDiscard(false);
    } catch (error) {
      report("admin.foundations.errors.discard", error);
    } finally {
      setBusy(false);
    }
  }

  async function revert(version: number): Promise<boolean> {
    if (!ready) return false;
    setBusy(true);
    try {
      const published = await revertFoundations(version, ready.draft.revision);
      setEditing(null);
      await afterPublishing(published.version, "admin.foundations.history.reverted");
      return true;
    } catch (error) {
      report("admin.foundations.errors.revert", error);
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (state.status === "forbidden") {
    return <p className="m-0">{t("admin.foundations.forbidden")}</p>;
  }
  if (state.status === "loading") {
    return <p className="m-0 text-muted-foreground">{t("common.loading")}</p>;
  }
  if (state.status === "error") {
    return <p className="m-0 text-destructive">{t("admin.foundations.errors.load")}</p>;
  }

  const { draft, published } = state;
  const changes = countChanges(published?.document ?? null, draft.document);
  const working = busy || publishing;

  return (
    <section className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h2 className="m-0">{t("admin.foundations.title")}</h2>
        <p className="m-0 text-sm text-muted-foreground">{t("admin.foundations.intro")}</p>
      </header>

      {/* Where the draft stands against what students read, and the two ways out of it. */}
      <div className="flex flex-col gap-3 rounded-md border border-border px-3 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <p className="m-0 min-w-0 flex-1 text-sm">
            {published
              ? t("admin.foundations.status.published", {
                  version: published.version,
                  date: new Date(published.publishedAt).toLocaleString(i18n.language),
                  name: published.system
                    ? t("admin.foundations.history.system")
                    : published.publishedByName,
                })
              : t("admin.foundations.status.nothing")}
          </p>
          {changes > 0 ? (
            <Badge variant="secondary">
              {t("admin.foundations.status.changes", { count: changes })}
            </Badge>
          ) : (
            <span className="text-xs text-muted-foreground">
              {t("admin.foundations.status.clean")}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button disabled={working || changes === 0} onClick={() => void publish(false)}>
            {publishing ? <Loader2 className="animate-spin" /> : <Send />}
            {t(publishing ? "admin.foundations.publish.checking" : "admin.foundations.publish.button")}
          </Button>
          <Button
            variant="outline"
            disabled={working || changes === 0}
            onClick={() => setConfirmDiscard(true)}
          >
            <Undo2 />
            {t("admin.foundations.discard.button")}
          </Button>
          <span className="text-xs text-muted-foreground">{t("admin.foundations.publish.hint")}</span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label={t("admin.foundations.views.label")}>
        {VIEWS.map((candidate) => (
          <Button
            key={candidate}
            size="sm"
            variant={view === candidate ? "default" : "outline"}
            aria-pressed={view === candidate}
            onClick={() => setView(candidate)}
          >
            {t(`admin.foundations.views.${candidate}`)}
          </Button>
        ))}
      </div>

      {view === "tools" && (
        <ToolsPanel
          draft={draft.document}
          published={published?.document ?? null}
          language={language}
          busy={working}
          commit={commit}
          onPreview={(tool) => setPreview({ kind: "draft", document: draft.document, tool })}
          onEditTopic={(topicId) => {
            setEditing(topicId);
            setView("topics");
          }}
        />
      )}

      {view === "topics" && (
        <TopicsPanel
          draft={draft.document}
          language={language}
          busy={working}
          commit={commit}
          editing={editing}
          onEditing={setEditing}
        />
      )}

      {view === "history" && (
        <HistoryPanel
          pendingChanges={changes}
          busy={working}
          onPreview={(version) =>
            setPreview({ kind: "version", version, tool: FOUNDATION_TOOLS[0].id })
          }
          onRevert={revert}
        />
      )}

      <PreviewDialog source={preview} language={language} onClose={() => setPreview(null)} />

      <PublishIssuesDialog
        issues={issues}
        document={draft.document}
        language={language}
        busy={publishing}
        onClose={() => setIssues(null)}
        onPublishAnyway={() => void publish(true)}
      />

      <ConfirmDialog
        open={confirmDiscard}
        title={t("admin.foundations.discard.title")}
        description={t("admin.foundations.discard.body", { count: changes })}
        confirmLabel={t("admin.foundations.discard.confirm")}
        busy={busy}
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={() => void discard()}
      />
    </section>
  );
}

/** The publication refusals that come with a list to show, or `null` for any other error. */
function publishIssues(error: ApiError): PublishIssues | null {
  const details = (error.details ?? {}) as {
    problems?: PublishProblem[];
    broken?: LinkIssue[];
    unverified?: LinkIssue[];
  };

  switch (error.code) {
    case "incomplete":
      return { kind: "incomplete", problems: details.problems ?? [] };
    case "broken_links":
      return { kind: "broken", broken: details.broken ?? [], unverified: details.unverified ?? [] };
    case "links_unverified":
      return { kind: "unverified", unverified: details.unverified ?? [] };
    default:
      return null;
  }
}
