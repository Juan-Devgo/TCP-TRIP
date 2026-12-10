import { useId } from "react";
import { useTranslation } from "react-i18next";
import { BookOpenText, ExternalLink } from "lucide-react";

import { Markdown } from "@/components/common/Markdown";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useTabId } from "@/context/TabsProvider";
import { useRegisterFoundation } from "@/context/ToolActionsProvider";
import {
  referenceUrl,
  type FoundationReference,
  type FoundationTopic,
  type ToolFoundation as ToolFoundationContent,
} from "@/lib/foundations/contract";
import { cn } from "@/lib/utils";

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
 * The "Theoretical foundation" section every tool renders below itself: one
 * card per topic, each a short explanation followed by links to the exact
 * RFC section (or other standard) it comes from.
 *
 * A tool only passes its content (`src/features/<tool>/foundation.ts`).
 * Rendering this component is also what puts the "Theoretical foundation"
 * button in the content toolbar — there is nothing else to wire.
 */
export function ToolFoundation({
  foundation,
  className,
}: {
  foundation: ToolFoundationContent;
  className?: string;
}) {
  const { t } = useTranslation();
  const tabId = useTabId();
  const headingId = useId();
  useRegisterFoundation();

  return (
    <section
      id={foundationSectionId(tabId)}
      aria-labelledby={headingId}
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
        <p className="m-0 text-sm text-muted-foreground">
          {t("foundation.description")}
        </p>
      </header>

      {/* Two columns as soon as each card keeps a comfortable line length
          (about 20rem of text), not only on very wide screens. */}
      <div className="grid gap-5 @2xl:grid-cols-2">
        {foundation.topics.map((topic) => (
          <TopicCard key={topic.key} topic={topic} />
        ))}
      </div>
    </section>
  );
}

function TopicCard({ topic }: { topic: FoundationTopic }) {
  const { t } = useTranslation();
  const referencesId = useId();

  return (
    <Card className="bg-sidebar">
      <CardHeader>
        <CardTitle>
          <h3 className="m-0 text-base font-semibold">{t(`${topic.key}.title`)}</h3>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-5">
        <Markdown
          source={t(`${topic.key}.body`)}
          className="gap-3 text-sm leading-relaxed [&>*]:my-0"
        />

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
            {topic.references.map((reference) => (
              <li key={referenceUrl(reference) + reference.title} className="m-0 p-0">
                <ReferenceLink reference={reference} />
              </li>
            ))}
          </ul>
        </nav>
      </CardContent>
    </Card>
  );
}

function ReferenceLink({ reference }: { reference: FoundationReference }) {
  const { t } = useTranslation();
  const label =
    reference.kind === "document"
      ? reference.title
      : reference.section !== undefined
        ? t("foundation.rfcSection", { rfc: reference.rfc, section: reference.section })
        : reference.appendix !== undefined
          ? t("foundation.rfcAppendix", { rfc: reference.rfc, appendix: reference.appendix })
          : t("foundation.rfc", { rfc: reference.rfc });

  // Plain inline text, not a flex row: a long RFC title wraps under its label
  // instead of squeezing the label into a narrow column of its own.
  return (
    <a
      href={referenceUrl(reference)}
      target="_blank"
      rel="noopener noreferrer"
      className="text-sm leading-snug text-secondary-ink no-underline hover:underline"
    >
      <span className="font-medium">{label}</span>
      {reference.kind === "rfc" && (
        <span className="text-muted-foreground">: {reference.title}</span>
      )}
      <ExternalLink
        className="ml-1.5 inline-block size-3 align-baseline"
        aria-hidden="true"
      />
      <span className="sr-only">{t("foundation.opensInNewTab")}</span>
    </a>
  );
}
