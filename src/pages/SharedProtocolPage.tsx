import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { SignInButton, useAuth } from "@clerk/clerk-react";
import { useQueryClient } from "@tanstack/react-query";
import { CircleCheck, FolderPlus, Info, TriangleAlert } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { LanguageToggle } from "@/components/common/LanguageToggle";
import { ModeToggle } from "@/components/common/ModeToggle";
import { HOME_PATH } from "@/config/navigation";
import { SharedProtocolView } from "@/features/protocol-builder";
import type { ProtocolDocument } from "@/features/protocol-builder";
import { SHARED_PROTOCOL_PREFIX } from "@/lib/protocols/contract";
import {
  copySharedProtocol,
  getSharedProtocol,
  protocolKeys,
  type CopyOutcome,
} from "@/services/protocols";

type State =
  | { status: "loading" }
  | { status: "found"; document: ProtocolDocument }
  | { status: "missing" }
  | { status: "error" };

/**
 * What a share link opens: one protocol, read-only, **signed out**. It is
 * rendered outside the app shell (see `src/app.tsx`) — no sidebar, no tabs and
 * no sign-in wall, because the person following the link may have none of it.
 */
export function SharedProtocolPage({ shareId }: { shareId: string }) {
  const { t } = useTranslation();
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;

    getSharedProtocol(shareId)
      .then((shared) => {
        if (cancelled) return;
        setState(
          shared ? { status: "found", document: shared.document } : { status: "missing" },
        );
      })
      .catch((error: unknown) => {
        console.error("Could not load the shared protocol", error);
        if (!cancelled) setState({ status: "error" });
      });

    return () => {
      cancelled = true;
    };
  }, [shareId]);

  return (
    <div className="min-h-svh bg-background">
      <header className="flex items-center justify-between gap-4 border-b px-6 py-3">
        <Link to={HOME_PATH} className="font-semibold">
          TCP-TRIP
        </Link>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground text-sm">{t("page.shared.badge")}</span>
          <LanguageToggle />
          <ModeToggle />
        </div>
      </header>

      <main className="typeset typeset-docs mx-auto w-full max-w-[52em] px-6 py-8">
        {state.status === "loading" && (
          <p className="text-muted-foreground">{t("page.shared.loading")}</p>
        )}

        {state.status === "found" && (
          <div className="flex flex-col gap-6">
            <AddToLibrary shareId={shareId} />
            <SharedProtocolView document={state.document} />
          </div>
        )}

        {state.status !== "loading" && state.status !== "found" && (
          <div className="flex flex-col gap-2">
            <h1 className="m-0">
              {t(
                state.status === "missing"
                  ? "page.shared.notFound.title"
                  : "page.shared.error.title",
              )}
            </h1>
            <p className="m-0 text-muted-foreground">
              {t(
                state.status === "missing"
                  ? "page.shared.notFound.description"
                  : "page.shared.error.description",
              )}
            </p>
            <Link to={HOME_PATH} className="text-primary-ink">
              {t("page.shared.openApp")}
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}

type CopyState =
  | { status: "idle" }
  | { status: "busy" }
  | { status: "done"; outcome: CopyOutcome; name: string }
  | { status: "error" };

/**
 * «Añadir a mis protocolos»: the only way a protocol somebody else made gets
 * into the encoder and the decoder, which read the caller's library alone. It
 * saves an independent copy, so the author's later edits never change it.
 */
function AddToLibrary({ shareId }: { shareId: string }) {
  const { t } = useTranslation();
  const { isLoaded, isSignedIn } = useAuth();
  const queryClient = useQueryClient();
  const [copy, setCopy] = useState<CopyState>({ status: "idle" });

  if (!isLoaded) return null;

  if (!isSignedIn) {
    return (
      <SignInButton mode="modal">
        <Button variant="outline" className="self-start">
          <FolderPlus />
          {t("page.shared.copy.signIn")}
        </Button>
      </SignInButton>
    );
  }

  async function add() {
    setCopy({ status: "busy" });
    try {
      const { outcome, protocol } = await copySharedProtocol(shareId);
      setCopy({ status: "done", outcome, name: protocol.document.name });
      await queryClient.invalidateQueries({ queryKey: protocolKeys.all });
    } catch (error) {
      console.error("Could not copy the shared protocol", error);
      setCopy({ status: "error" });
    }
  }

  if (copy.status === "done") {
    const Icon = copy.outcome === "copied" ? CircleCheck : Info;
    return (
      <Alert variant={copy.outcome === "copied" ? "success" : "default"} role="status">
        <Icon />
        <AlertDescription>
          {t(`page.shared.copy.${copy.outcome}`, { name: copy.name })}
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <Button
        className="self-start"
        disabled={copy.status === "busy"}
        onClick={() => void add()}
      >
        <FolderPlus />
        {t(copy.status === "busy" ? "page.shared.copy.busy" : "page.shared.copy.button")}
      </Button>
      {copy.status === "error" && (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertDescription>{t("page.shared.copy.error")}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}

/** The share id in a pathname, or `null` when the path is not a share link. */
export function sharedProtocolId(pathname: string): string | null {
  if (!pathname.startsWith(SHARED_PROTOCOL_PREFIX)) return null;

  const shareId = pathname.slice(SHARED_PROTOCOL_PREFIX.length).replace(/\/+$/, "");
  return shareId === "" ? null : decodeURIComponent(shareId);
}
