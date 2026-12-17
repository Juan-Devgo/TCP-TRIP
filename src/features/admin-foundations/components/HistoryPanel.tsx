import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { Eye, History } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/features/admin-foundations/components/ConfirmDialog";
import type { FoundationVersionSummary } from "@/lib/foundations/contract";
import { listFoundationVersions } from "@/services/foundations";

export const HISTORY_KEY = ["foundation-admin", "history"] as const;

/**
 * Every published version, newest first: who published it and when, a
 * preview of any of them, and a revert that publishes an old one's content
 * as a new version — the history itself is never rewritten.
 */
export function HistoryPanel({
  pendingChanges,
  busy,
  onPreview,
  onRevert,
}: {
  /** Unpublished changes the revert would replace — the confirmation warns. */
  pendingChanges: number;
  busy: boolean;
  onPreview: (version: number) => void;
  onRevert: (version: number) => Promise<boolean>;
}) {
  const { t, i18n } = useTranslation();
  const history = useQuery({ queryKey: HISTORY_KEY, queryFn: listFoundationVersions });
  const [reverting, setReverting] = useState<FoundationVersionSummary | null>(null);

  if (history.isPending) return <Skeleton className="h-32 w-full" />;
  if (history.isError) {
    return <p className="m-0 text-destructive">{t("admin.foundations.history.error")}</p>;
  }
  if (history.data.length === 0) {
    return <p className="m-0">{t("admin.foundations.history.empty")}</p>;
  }

  const latest = history.data[0]?.version;

  return (
    <div className="flex flex-col gap-3">
      {history.data.map((entry) => (
        <article
          key={entry.version}
          className="flex flex-col gap-2 rounded-md border border-border px-3 py-3"
        >
          <header className="flex flex-wrap items-baseline gap-2">
            <h3 className="m-0 min-w-0 flex-1 text-base">
              {t("admin.foundations.history.version", { version: entry.version })}
            </h3>
            {entry.version === latest && (
              <Badge>{t("admin.foundations.history.current")}</Badge>
            )}
          </header>

          <p className="m-0 text-xs text-muted-foreground">
            {t("admin.foundations.history.meta", {
              date: new Date(entry.publishedAt).toLocaleString(i18n.language),
              name: entry.system ? t("admin.foundations.history.system") : entry.publishedByName,
            })}
            {entry.revertedFrom !== null &&
              ` · ${t("admin.foundations.history.revertedFrom", { version: entry.revertedFrom })}`}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => onPreview(entry.version)}>
              <Eye />
              {t("admin.foundations.preview.open")}
            </Button>
            {entry.version !== latest && (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => setReverting(entry)}
              >
                <History />
                {t("admin.foundations.history.revert")}
              </Button>
            )}
          </div>
        </article>
      ))}

      <ConfirmDialog
        open={reverting !== null}
        destructive={pendingChanges > 0}
        title={t("admin.foundations.history.revertTitle", { version: reverting?.version ?? 0 })}
        description={t("admin.foundations.history.revertBody", {
          version: reverting?.version ?? 0,
        })}
        confirmLabel={t("admin.foundations.history.revert")}
        busy={busy}
        onCancel={() => setReverting(null)}
        onConfirm={() => {
          if (!reverting) return;
          void onRevert(reverting.version).then((done) => done && setReverting(null));
        }}
      >
        {pendingChanges > 0 && (
          <p className="m-0 text-sm text-destructive">
            {t("admin.foundations.history.revertLoses", { count: pendingChanges })}
          </p>
        )}
      </ConfirmDialog>
    </div>
  );
}
