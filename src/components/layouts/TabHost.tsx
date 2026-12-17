import type { ComponentType } from "react";

import { tabButtonId, tabPanelId } from "@/components/layouts/TabBar";
import { TabScopeProvider, useTabs } from "@/context/TabsProvider";
import { AsciiConverter } from "@/features/ascii-converter";
import { Base64Converter } from "@/features/base64-converter";
import { AssignExercise, MyCourses } from "@/features/classroom";
import { HeaderDecoder } from "@/features/header-decoder";
import { HashCalculator } from "@/features/hash-calculator";
import { HeaderEncoder } from "@/features/header-encoder";
import { IPv4Calculator } from "@/features/ipv4-calculator";
import { IPv4Checksum } from "@/features/ipv4-checksum";
import { IPv4Fragmentation } from "@/features/ipv4-fragmentation";
import { NumberBaseConverter } from "@/features/number-base-converter";
import { MyPresentations, NewPresentation } from "@/features/presentation-editor";
import { PresentationReview } from "@/features/presentation-review";
import { MyProtocols, ProtocolBuilder } from "@/features/protocol-builder";
import { CreateExercises, MyExercises } from "@/features/teacher-exercises";
import { FoundationManager } from "@/features/admin-foundations";
import { TheoryMenuManager } from "@/features/admin-theory";
import { TheoryPresentationPage } from "@/features/theory-presentations";
import { findPage, type PagePath } from "@/config/navigation";
import { HOME_PAGE_LAYOUT, pageLayout } from "@/config/pageLayout";
import { cn } from "@/lib/utils";
import { HomePage } from "@/pages/HomePage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { PlaceholderPage } from "@/pages/PlaceholderPage";

/**
 * The component behind each page of `src/config/navigation.ts`. Keys are typed
 * as `PagePath`, the literal union derived from the nav tree: a misspelled or
 * stale path is a compile error, not a tab that silently falls back to the
 * placeholder. A page with no entry here renders the placeholder, so the
 * sidebar never opens a blank tab.
 */
const PAGE_COMPONENTS: Partial<Record<PagePath, ComponentType>> = {
  "/tools/converters/number-bases": NumberBaseConverter,
  "/tools/converters/ascii": AsciiConverter,
  "/tools/converters/base64": Base64Converter,
  "/tools/calculators/ipv4": IPv4Calculator,
  "/tools/calculators/fragmentation": IPv4Fragmentation,
  "/tools/calculators/checksum": IPv4Checksum,
  "/tools/calculators/hash": HashCalculator,
  "/generic-protocol/new": ProtocolBuilder,
  "/generic-protocol/mine": MyProtocols,
  "/generic-protocol/encoder": HeaderEncoder,
  "/generic-protocol/decoder": HeaderDecoder,
  "/theory/presentations": TheoryPresentationPage,
  "/teacher/presentations/new": NewPresentation,
  "/teacher/presentations/mine": MyPresentations,
  "/admin/presentations": PresentationReview,
  "/admin/theory": TheoryMenuManager,
  "/admin/foundations": FoundationManager,
  "/teacher/exercises/new": CreateExercises,
  "/teacher/exercises/mine": MyExercises,
  "/teacher/courses/mine": MyCourses,
  "/teacher/courses/assign": AssignExercise,
};

export function TabHost() {
  const { tabs, activeTabId } = useTabs();

  return (
    <>
      {tabs.map((tab) => {
        const isActive = tab.id === activeTabId;

        return (
          <TabScopeProvider
            key={tab.id}
            tabId={tab.id}
            isActive={isActive}
            path={tab.history.current}
          >
            {/* Inactive tabs stay mounted — that is what preserves their state.
                Anything global inside them must gate on `useIsTabActive()`.
                `flow-root` keeps a page's own top margin inside its panel:
                without it the margin collapses out and is lost. */}
            <div
              id={tabPanelId(tab.id)}
              role="tabpanel"
              aria-labelledby={tabButtonId(tab.id)}
              className={cn(
                "mx-auto flow-root w-full",
                pageLayout(tab.rootPath),
                !isActive && "hidden",
              )}
            >
              <TabContent path={tab.rootPath} />
            </div>
          </TabScopeProvider>
        );
      })}

      {activeTabId === null && (
        <div className={cn("mx-auto flow-root w-full", HOME_PAGE_LAYOUT)}>
          <HomePage />
        </div>
      )}
    </>
  );
}

function TabContent({ path }: { path: string }) {
  const Page = PAGE_COMPONENTS[path as PagePath];
  if (Page) return <Page />;

  const page = findPage(path);
  if (page) return <PlaceholderPage titleKey={page.titleKey} />;

  return <NotFoundPage path={path} />;
}
