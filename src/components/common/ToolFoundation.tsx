import { useId, useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { BookOpenText, ExternalLink, Hourglass, RotateCw } from "lucide-react";

import { Markdown } from "@/components/common/Markdown";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useTabId } from "@/context/TabsProvider";
import { useRegisterFoundation } from "@/context/ToolActionsProvider";
import {
  foundationLanguage,
  referenceUrl,
  type FoundationLanguage,
  type FoundationReference,
  type FoundationTopic,
} from "@/lib/foundations/contract";
import type { FoundationToolId } from "@/lib/foundations/tools";
import { cn } from "@/lib/utils";
import { useToolFoundation } from "@/services/foundations";

/**
 * The id of a tab's foundation section. Scoped by tab because inactive tabs
 * stay mounted: two open tools would otherwise share one id.
 */
export function foundationSectionId(tabId: string | null): string {
  return tabId ? `tool-foundation-${tabId}` : "tool-foundation";
}

/**
 * Brings the foundation of a tab into view and moves the focus to its
 * heading, so a keyboard or screen-reader user lands where the eyes do.
 */
export function scrollToFoundation(tabId: string | null): void {
  const section = document.getElementById(foundationSectionId(tabId));
  if (!section) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  section.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  section.querySelector<HTMLElement>("[data-foundation-heading]")?.focus({
    preventScroll: true,
  });
}

/**
 * The "Theoretical foundation" section every tool renders last in its page:
 * the topics an administrator published for it, one card each, every card
 * closing with links to the exact RFC section (or other standard) it comes
 * from.
 *
 * A tool passes only its id (`src/lib/foundations/tools.ts`). Rendering this
 * component is also what puts the "Theoretical foundation" button in the
 * content toolbar — there is nothing else to wire. The button stays while the
 * content loads, fails or has not been written yet: it then leads to the
 * message that says so.
 */
export function ToolFoundation({
  tool,
  className,
}: {
  tool: FoundationToolId;
  className?: string;
}) {
  const { i18n } = useTranslation();
  const tabId = useTabId();
  const foundation = useToolFoundation(tool);
  useRegisterFoundation();

  const content: FoundationContent = foundation.isPending
    ? { status: "loading" }
    : foundation.isError
      ? { status: "error", retry: () => void foundation.refetch() }
      : { status: "ready", topics: foundation.data.topics };

  return (
    <FoundationSection
      id={foundationSectionId(tabId)}
      content={content}
      language={foundationLanguage(i18n.resolvedLanguage ?? i18n.language)}
      {...(className ? { className } : {})}
    />
  );
}

export type FoundationContent =
  | { status: "loading" }
  | { status: "error"; retry: () => void }
  | { status: "ready"; topics: readonly FoundationTopic[] };

/**
 * The section itself, from topics already in hand. `ToolFoundation` feeds it
 * the published version; the admin panel's preview feeds it a draft or an
 * older version in either language, so what the admin checks is exactly
 * what a student will read.
 */
export function FoundationSection({
  content,
  language,
  id,
  className,
}: {
  content: FoundationContent;
  /** Topics and the section's own copy are read in this language. */
  language: FoundationLanguage;
  id?: string;
  className?: string;
}) {
  const { i18n } = useTranslation();
  const t = useMemo(() => i18n.getFixedT(language), [i18n, language]);
  const headingId = useId();

  return (
    <section
      id={id}
      lang={language}
      aria-labelledby={headingId}
      aria-busy={content.status === "loading"}
      className={cn(
        "@container flex w-full scroll-mt-6 flex-col gap-6 border-t border-border pt-10",
        className,
      )}
    >
      <header className="flex max-w-3xl flex-col gap-1.5">
        <h2
          id={headingId}
          tabIndex={-1}
          data-foundation-heading
          className="m-0 flex items-center gap-2 text-xl font-semibold outline-none"
        >
          <BookOpenText className="size-6 text-primary-ink" aria-hidden="true" />
          {t("foundation.title")}
        </h2>
        <p className="m-0 text-sm text-muted-foreground">{t("foundation.description")}</p>
      </header>

      {content.status === "loading" && (
        <div className="grid gap-5 @2xl:grid-cols-2">
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
        </div>
      )}

      {content.status === "error" && (
        <div className="flex flex-wrap items-center gap-3 rounded-md border border-border px-4 py-3">
          <p className="m-0 flex-1 text-sm text-destructive">{t("foundation.error")}</p>
          <Button size="sm" variant="outline" onClick={content.retry}>
            <RotateCw />
            {t("foundation.retry")}
          </Button>
        </div>
      )}

      {content.status === "ready" && content.topics.length === 0 && (
        <p className="m-0 flex items-center gap-2 rounded-md border border-dashed border-border px-4 py-3 text-sm text-muted-foreground">
          <Hourglass className="size-4 shrink-0" aria-hidden="true" />
          {t("foundation.empty")}
        </p>
      )}

      {content.status === "ready" && content.topics.length > 0 && (
        // Two columns as soon as each card keeps a comfortable line length
        // (about 20rem of text), not only on very wide screens.
        <div className="grid gap-5 @2xl:grid-cols-2">
          {content.topics.map((topic) => (
            <TopicCard key={topic.id} topic={topic} language={language} t={t} />
          ))}
        </div>
      )}
    </section>
  );
}

function TopicCard({
  topic,
  language,
  t,
}: {
  topic: FoundationTopic;
  language: FoundationLanguage;
  t: TFunction;
}) {
  const referencesId = useId();

  return (
    <Card className="bg-sidebar">
      <CardHeader>
        <CardTitle>
          <h3 className="m-0 text-base font-semibold">{topic.title[language]}</h3>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-5">
        <Markdown
          source={topic.body[language]}
          className="gap-3 text-sm leading-relaxed [&>*]:my-0"
        />

        {topic.references.length > 0 && (
          <nav
            aria-labelledby={referencesId}
            className="mt-auto flex flex-col gap-2 border-t border-border pt-4"
          >
            <h4
              id={referencesId}
              className="m-0 text-xs font-medium tracking-wide text-muted-foreground uppercase"
            >
              {t("foundation.references")}
            </h4>
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {topic.references.map((reference, index) => (
                <li key={index} className="m-0 p-0">
                  <ReferenceLink reference={reference} t={t} />
                </li>
              ))}
            </ul>
          </nav>
        )}
      </CardContent>
    </Card>
  );
}

/** `RFC 791, sección 3.1` — the label a reference is cited by, in the given language. */
export function referenceLabel(reference: FoundationReference, t: TFunction): string {
  if (reference.kind === "document") return reference.title;
  if (reference.section !== undefined) {
    return t("foundation.rfcSection", { rfc: reference.rfc, section: reference.section });
  }
  if (reference.appendix !== undefined) {
    return t("foundation.rfcAppendix", { rfc: reference.rfc, appendix: reference.appendix });
  }
  return t("foundation.rfc", { rfc: reference.rfc });
}

export function ReferenceLink({
  reference,
  t,
}: {
  reference: FoundationReference;
  t: TFunction;
}) {
  // Plain inline text, not a flex row: a long RFC title wraps under its label
  // instead of squeezing the label into a narrow column of its own.
  return (
    <a
      href={referenceUrl(reference)}
      target="_blank"
      rel="noopener noreferrer"
      className="text-sm leading-snug text-secondary-ink no-underline hover:underline"
    >
      <span className="font-medium">{referenceLabel(reference, t)}</span>
      {reference.kind === "rfc" && (
        <span className="text-muted-foreground">: {reference.title}</span>
      )}
      <ExternalLink className="ml-1.5 inline-block size-3 align-baseline" aria-hidden="true" />
      <span className="sr-only">{t("foundation.opensInNewTab")}</span>
    </a>
  );
}
