import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { SignInButton, useAuth } from "@clerk/clerk-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Binary,
  Copy,
  Ellipsis,
  FileCode2,
  FolderOpen,
  History,
  Layers,
  Link2,
  Loader2,
  Plus,
  ScanSearch,
  Share2,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { useCrumbLabel } from "@/context/PageChromeProvider";
import {
  TabScopeProvider,
  useIsTabActive,
  useTabId,
  useTabPath,
} from "@/context/TabsProvider";
import { ProtocolBuilder } from "@/features/protocol-builder/components/ProtocolBuilder";
import {
  byLastEdited,
  duplicateName,
  groupByOrigin,
  protocolSize,
  type ProtocolOrigin,
} from "@/features/protocol-builder/lib/protocolList";
import { cn } from "@/lib/utils";
import {
  deleteProtocol,
  ProtocolApiError,
  protocolKeys,
  protocolShareUrl,
  saveProtocol,
  shareProtocol,
  useProtocols,
  type StoredProtocol,
} from "@/services/protocols";

/** The tab's own path; a segment after it is the protocol being edited. */
const BASE_PATH = "/generic-protocol/mine";
const NEW_PATH = "/generic-protocol/new";
const TOOL_PATHS = {
  encoder: "/generic-protocol/encoder",
  decoder: "/generic-protocol/decoder",
} as const;

/**
 * The listing's column. The tab panel is full width because the builder this
 * tab also hosts needs every pixel; the listing is not the builder.
 */
const LIST_COLUMN = "mx-auto w-full max-w-[42em] px-2";

/** How the listing is laid out: one grid by last edit, or one per origin. */
type ListView = "recent" | "origin";

/** Which protocol the path points at, or `null` for the listing. */
export function protocolIdFromPath(pathname: string): string | null {
  if (!pathname.startsWith(`${BASE_PATH}/`)) return null;

  const id = pathname.slice(BASE_PATH.length + 1);
  return id === "" ? null : decodeURIComponent(id);
}

function isSignedOut(error: unknown): boolean {
  return error instanceof ProtocolApiError && error.isUnauthenticated;
}

/**
 * `Mis Protocolos`: the caller's library — what they designed and what they
 * added from a share link — and the builder for whichever one is open.
 * Protocols belong to an account, so a signed-out visitor is asked to sign in.
 */
export function MyProtocols() {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) return <Spinner />;
  if (!isSignedIn) return <SignedOutLibrary />;
  return <ProtocolLibrary />;
}

/**
 * Opening a protocol is **navigation inside this tab**
 * (`/generic-protocol/mine/<id>` is not a registered page), which gives the
 * URL, the breadcrumb and the per-tab back button for free.
 *
 * Unlike `Mis Presentaciones`, every editor opened stays mounted (hidden) for
 * as long as the tab lives: leaving one with unsaved changes — breadcrumb,
 * back arrow, another card — must find the draft, and its undo history, as it
 * was left.
 */
function ProtocolLibrary() {
  const { t } = useTranslation();
  const pathname = useTabPath();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const library = useProtocols(true);
  const [view, setView] = useState<ListView>("recent");
  const [opened, setOpened] = useState<readonly string[]>([]);
  const [dirty, setDirty] = useState<ReadonlySet<string>>(() => new Set());
  const [deleting, setDeleting] = useState<StoredProtocol | null>(null);

  const openId = protocolIdFromPath(pathname);
  const protocols = library.data ?? [];
  const current = openId === null ? undefined : protocols.find((p) => p.id === openId);

  // The first visit mounts the editor; later ones find it where it was.
  if (current && !opened.includes(current.id)) setOpened([...opened, current.id]);

  // The crumb names the protocol, not its id.
  useCrumbLabel(
    current ? pathname : null,
    current ? current.document.name.trim() || t("tools.protocolBuilder.untitled") : null,
  );

  const markDirty = useCallback((id: string, value: boolean) => {
    setDirty((previous) => {
      if (previous.has(id) === value) return previous;
      const next = new Set(previous);
      if (value) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const refresh = () => queryClient.invalidateQueries({ queryKey: protocolKeys.all });

  function errorText(error: unknown, fallback: string): string {
    return t(isSignedOut(error) ? "tools.myProtocols.errors.signedOut" : fallback);
  }

  async function share(protocol: StoredProtocol) {
    const title = t("tools.myProtocols.toast.share");
    let url: string;
    try {
      url = protocolShareUrl(await shareProtocol(protocol.id));
      if (protocol.shareId === null) void refresh();
    } catch (error) {
      console.error("Could not share the protocol", error);
      toast.add({ title, type: "error", description: errorText(error, "tools.myProtocols.errors.share") });
      return;
    }

    try {
      await navigator.clipboard.writeText(url);
      toast.add({ title, type: "success", description: t("tools.myProtocols.toast.shareDone") });
    } catch {
      // No clipboard (an insecure origin, a denied permission): the link is
      // still the outcome, so hand it over in the toast.
      toast.add({
        title,
        type: "warning",
        description: t("tools.myProtocols.toast.shareManual", { url }),
      });
    }
  }

  async function duplicate(protocol: StoredProtocol) {
    const title = t("tools.myProtocols.toast.duplicate");
    const name = duplicateName(protocol.document.name, (base) =>
      t("tools.myProtocols.copyName", { name: base }),
    );
    try {
      await saveProtocol({ ...protocol.document, name });
      void refresh();
      toast.add({
        title,
        type: "success",
        description: t("tools.myProtocols.toast.duplicateDone", { name }),
      });
    } catch (error) {
      console.error("Could not duplicate the protocol", error);
      toast.add({
        title,
        type: "error",
        description: errorText(error, "tools.myProtocols.errors.duplicate"),
      });
    }
  }

  async function remove(protocol: StoredProtocol) {
    const title = t("tools.myProtocols.toast.delete");
    const name = protocol.document.name;
    try {
      await deleteProtocol(protocol.id);
      queryClient.setQueryData<StoredProtocol[]>(protocolKeys.all, (rows) =>
        rows?.filter((row) => row.id !== protocol.id),
      );
      void refresh();
      setOpened((ids) => ids.filter((id) => id !== protocol.id));
      markDirty(protocol.id, false);
      setDeleting(null);
      toast.add({
        title,
        type: "success",
        description: t("tools.myProtocols.toast.deleteDone", { name }),
      });
    } catch (error) {
      console.error("Could not delete the protocol", error);
      toast.add({
        title,
        type: "error",
        description: errorText(error, "tools.myProtocols.errors.delete"),
      });
    }
  }

  const open = (protocol: StoredProtocol) =>
    navigate(`${BASE_PATH}/${encodeURIComponent(protocol.id)}`);

  const useIn = (tool: keyof typeof TOOL_PATHS, protocol: StoredProtocol) =>
    navigate(`${TOOL_PATHS[tool]}?protocol=${encodeURIComponent(protocol.id)}`);

  const cardHandlers: CardHandlers = {
    onOpen: open,
    onUseIn: useIn,
    onShare: (protocol) => void share(protocol),
    onDuplicate: (protocol) => void duplicate(protocol),
    onDelete: setDeleting,
  };

  // A protocol gone from the library (deleted here or in another tab) takes
  // its editor with it.
  const editors = opened.flatMap((id) => {
    const protocol = protocols.find((candidate) => candidate.id === id);
    return protocol ? [protocol] : [];
  });

  return (
    <>
      {editors.map((protocol) => (
        <EditorScope key={protocol.id} visible={protocol.id === openId}>
          <ProtocolBuilder
            initial={protocol}
            publishActions={protocol.id === openId}
            onDirtyChange={(value) => markDirty(protocol.id, value)}
          />
        </EditorScope>
      ))}

      {openId !== null ? (
        <OpenedState
          pending={library.isPending}
          failed={library.isError}
          found={current !== undefined}
          onBack={() => navigate(BASE_PATH)}
        />
      ) : library.isSuccess && protocols.length === 0 ? (
        <EmptyLibrary onNew={() => navigate(NEW_PATH)} />
      ) : (
        <section className={cn(LIST_COLUMN, "flex flex-col gap-6 py-8 sm:py-12")}>
          <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
            <div className="flex min-w-0 flex-1 basis-64 flex-col gap-1">
              <h1 className="m-0">{t("tools.myProtocols.title")}</h1>
              <p className="text-muted-foreground m-0">{t("tools.myProtocols.intro")}</p>
            </div>
            <Button className="shrink-0" onClick={() => navigate(NEW_PATH)}>
              <Plus />
              {t("tools.myProtocols.new")}
            </Button>
          </header>

          {library.isPending && (
            <p role="status" className="text-muted-foreground m-0">
              {t("common.loading")}
            </p>
          )}

          {library.isError && (
            <p role="alert" className="text-destructive m-0">
              {t("tools.myProtocols.errors.list")}
            </p>
          )}

          {library.isSuccess && (
            <Tabs value={view} onValueChange={(value: ListView) => setView(value)}>
              <TabsList aria-label={t("tools.myProtocols.view.label")}>
                <TabsTrigger value="recent">
                  <History />
                  {t("tools.myProtocols.view.recent")}
                </TabsTrigger>
                <TabsTrigger value="origin">
                  <Layers />
                  {t("tools.myProtocols.view.origin")}
                </TabsTrigger>
              </TabsList>

              <TabsContent value="recent" className="pt-4">
                <CardGrid
                  protocols={byLastEdited(protocols)}
                  dirty={dirty}
                  showOrigin
                  handlers={cardHandlers}
                />
              </TabsContent>

              <TabsContent value="origin" className="flex flex-col gap-6 pt-4">
                {groupByOrigin(protocols).map((group) => (
                  <section key={group.origin} className="flex flex-col gap-3">
                    <h3 className="m-0 flex items-baseline gap-2 text-base">
                      {t(`tools.myProtocols.groups.${group.origin}`)}
                      <span className="text-muted-foreground text-sm font-normal">
                        {group.items.length}
                      </span>
                    </h3>
                    <CardGrid
                      protocols={group.items}
                      dirty={dirty}
                      showOrigin={false}
                      handlers={cardHandlers}
                    />
                  </section>
                ))}
              </TabsContent>
            </Tabs>
          )}
        </section>
      )}

      <DeleteProtocolDialog
        protocol={deleting}
        onCancel={() => setDeleting(null)}
        onConfirm={remove}
      />
    </>
  );
}

/**
 * Keeps a hidden editor quiet: inside it the tab reads as inactive, so its
 * diagram's document listeners (Esc, the arrow keys) stand down while the
 * editor on screen — or the listing — has the keyboard.
 */
function EditorScope({ visible, children }: { visible: boolean; children: React.ReactNode }) {
  const tabId = useTabId();
  const tabActive = useIsTabActive();
  const path = useTabPath();

  const content = <div className={cn(!visible && "hidden")}>{children}</div>;
  if (tabId === null) return content;

  return (
    <TabScopeProvider tabId={tabId} isActive={tabActive && visible} path={path}>
      {content}
    </TabScopeProvider>
  );
}

/** What the tab shows under an editor path while there is no editor to show. */
function OpenedState({
  pending,
  failed,
  found,
  onBack,
}: {
  pending: boolean;
  failed: boolean;
  found: boolean;
  onBack: () => void;
}) {
  const { t } = useTranslation();

  if (pending) return <Spinner />;
  // The editor is on screen. No "back to the list" button: the breadcrumb and
  // the tab's back arrow already go there.
  if (found) return null;

  // "Not there" and "not yours" read the same, so neither gives away the other.
  return (
    <div className={cn(LIST_COLUMN, "flex flex-col gap-3 py-8 sm:py-12")}>
      <p className="m-0" role={failed ? "alert" : undefined}>
        {t(failed ? "tools.myProtocols.errors.list" : "tools.myProtocols.notFound")}
      </p>
      <Button variant="outline" className="self-start" onClick={onBack}>
        <ArrowLeft />
        {t("tools.myProtocols.backToList")}
      </Button>
    </div>
  );
}

type CardHandlers = {
  onOpen: (protocol: StoredProtocol) => void;
  onUseIn: (tool: keyof typeof TOOL_PATHS, protocol: StoredProtocol) => void;
  onShare: (protocol: StoredProtocol) => void;
  onDuplicate: (protocol: StoredProtocol) => void;
  onDelete: (protocol: StoredProtocol) => void;
};

function CardGrid({
  protocols,
  dirty,
  showOrigin,
  handlers,
}: {
  protocols: readonly StoredProtocol[];
  dirty: ReadonlySet<string>;
  /** Off inside an origin group, where the heading already says it. */
  showOrigin: boolean;
  handlers: CardHandlers;
}) {
  return (
    <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-3 p-0">
      {protocols.map((protocol) => (
        <ProtocolCard
          key={protocol.id}
          protocol={protocol}
          unsaved={dirty.has(protocol.id)}
          showOrigin={showOrigin}
          handlers={handlers}
        />
      ))}
    </ul>
  );
}

/** Where a protocol came from, as a colour dot a glance can read. */
const ORIGIN_DOT: Record<ProtocolOrigin, string> = {
  own: "bg-primary",
  copied: "bg-secondary",
};

function ProtocolCard({
  protocol,
  unsaved,
  showOrigin,
  handlers,
}: {
  protocol: StoredProtocol;
  unsaved: boolean;
  showOrigin: boolean;
  handlers: CardHandlers;
}) {
  const { t, i18n } = useTranslation();
  const origin: ProtocolOrigin = protocol.copied ? "copied" : "own";
  const size = protocolSize(protocol.document);
  const edited = new Date(protocol.updatedAt);
  const name = protocol.document.name.trim() || t("tools.protocolBuilder.untitled");

  return (
    <li className="bg-card text-card-foreground border-border hover:border-primary has-[button:focus-visible]:ring-ring/50 relative m-0 flex aspect-square min-w-0 flex-col gap-2 rounded-xl border p-3 transition-colors has-[button:focus-visible]:ring-[3px]">
      <div className="flex items-start justify-between gap-2">
        <span className="bg-muted text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-lg">
          <FileCode2 className="size-4" />
        </span>
        <span className="flex flex-col items-end gap-1 text-xs font-medium">
          {showOrigin && (
            <span className="flex items-center gap-1.5">
              <span className={cn("size-2 rounded-full", ORIGIN_DOT[origin])} />
              {t(`tools.myProtocols.origin.${origin}`)}
            </span>
          )}
          {protocol.shareId !== null && (
            <span
              className="text-muted-foreground flex items-center gap-1"
              title={t("tools.myProtocols.shared")}
            >
              <Link2 className="size-3.5" aria-hidden />
              <span className="sr-only">{t("tools.myProtocols.shared")}</span>
            </span>
          )}
        </span>
      </div>

      {/* The whole card opens the protocol: the title's hit area is stretched
          over it, so the menu below stays a separate control. */}
      <button
        type="button"
        className="line-clamp-2 cursor-pointer text-left font-semibold leading-snug outline-none after:absolute after:inset-0 after:rounded-xl"
        onClick={() => handlers.onOpen(protocol)}
      >
        {name}
      </button>

      {unsaved && (
        <span className="text-destructive -mt-1 flex items-center gap-1.5 text-xs font-medium">
          <span className="bg-destructive size-2 rounded-full" />
          {t("tools.myProtocols.unsaved")}
        </span>
      )}

      <div className="text-muted-foreground flex min-w-0 flex-col font-mono text-xs">
        {/* Wraps instead of truncating: the byte count is the point of it. */}
        <span>
          {t("tools.myProtocols.size", {
            fields: t("tools.myProtocols.fields", { count: size.fields }),
            bits: t("tools.myProtocols.bits", { count: size.bits }),
            bytes: size.bytes,
          })}
        </span>
        <span className="truncate">
          {t("tools.myProtocols.ruler", { count: size.rulerWidth })}
        </span>
      </div>

      <div className="mt-auto flex items-end justify-between gap-2">
        <time
          className="text-muted-foreground min-w-0 text-xs"
          dateTime={protocol.updatedAt}
          title={edited.toLocaleString(i18n.language)}
        >
          {t("tools.myProtocols.edited", {
            date: new Intl.DateTimeFormat(i18n.language, {
              dateStyle: "medium",
              timeStyle: "short",
            }).format(edited),
          })}
        </time>

        <CardMenu protocol={protocol} name={name} handlers={handlers} />
      </div>
    </li>
  );
}

function CardMenu({
  protocol,
  name,
  handlers,
}: {
  protocol: StoredProtocol;
  name: string;
  handlers: CardHandlers;
}) {
  const { t } = useTranslation();
  const label = t("tools.myProtocols.menu.label", { name });

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          // `relative` lifts it above the title's stretched hit area.
          <Button
            size="icon"
            variant="ghost"
            className="relative size-7 shrink-0"
            aria-label={label}
            title={label}
          />
        }
      >
        <Ellipsis />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-52">
        <DropdownMenuItem onClick={() => handlers.onUseIn("encoder", protocol)}>
          <Binary />
          {t("tools.myProtocols.menu.encoder")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handlers.onUseIn("decoder", protocol)}>
          <ScanSearch />
          {t("tools.myProtocols.menu.decoder")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => handlers.onShare(protocol)}>
          <Share2 />
          {t("tools.myProtocols.menu.share")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handlers.onDuplicate(protocol)}>
          <Copy />
          {t("tools.myProtocols.menu.duplicate")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={() => handlers.onDelete(protocol)}>
          <Trash2 />
          {t("tools.myProtocols.menu.delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Deleting cannot be undone, so it stops first — and a shared protocol says
 * what else goes with it: the public link. Copies other people already added
 * are their own rows and stay.
 */
function DeleteProtocolDialog({
  protocol,
  onCancel,
  onConfirm,
}: {
  protocol: StoredProtocol | null;
  onCancel: () => void;
  onConfirm: (protocol: StoredProtocol) => Promise<void>;
}) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  // Kept through the closing animation, after `protocol` is already null.
  const [shown, setShown] = useState<StoredProtocol | null>(protocol);
  if (protocol !== null && protocol !== shown) setShown(protocol);

  const name = shown?.document.name.trim() || t("tools.protocolBuilder.untitled");

  async function confirm() {
    if (!protocol) return;
    setBusy(true);
    try {
      await onConfirm(protocol);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={protocol !== null}
      onOpenChange={(open) => {
        if (!open && !busy) onCancel();
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{t("tools.myProtocols.delete.title", { name })}</DialogTitle>
          <DialogDescription>{t("tools.myProtocols.delete.description")}</DialogDescription>
        </DialogHeader>

        {shown?.shareId != null && (
          <p className="text-muted-foreground m-0 text-sm">
            {t("tools.myProtocols.delete.shared")}
          </p>
        )}

        <DialogFooter>
          <DialogClose render={<Button variant="outline" disabled={busy} />}>
            {t("tools.myProtocols.delete.cancel")}
          </DialogClose>
          <Button
            type="button"
            variant="destructive"
            disabled={busy}
            onClick={() => void confirm()}
          >
            {busy && <Loader2 className="animate-spin" />}
            {t("tools.myProtocols.delete.confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** No protocol yet: say so in the middle of the page, and offer the way out. */
function EmptyLibrary({ onNew }: { onNew: () => void }) {
  const { t } = useTranslation();

  return (
    <section className="mx-auto flex min-h-[60vh] max-w-[42em] flex-col items-center justify-center gap-3 text-center">
      <span className="bg-muted text-muted-foreground flex size-14 items-center justify-center rounded-2xl">
        <FileCode2 className="size-7" />
      </span>
      <h2 className="m-0">{t("tools.myProtocols.emptyTitle")}</h2>
      <p className="text-muted-foreground m-0 max-w-sm text-sm">
        {t("tools.myProtocols.emptyHint")}
      </p>
      <Button className="mt-2" onClick={onNew}>
        <Plus />
        {t("tools.myProtocols.new")}
      </Button>
    </section>
  );
}

/** A library belongs to an account: the honest answer signed out is "sign in". */
function SignedOutLibrary() {
  const { t } = useTranslation();

  return (
    <div className={cn(LIST_COLUMN, "flex min-h-[60vh] items-center")}>
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FolderOpen />
          </EmptyMedia>
          <EmptyTitle>{t("tools.myProtocols.signedOut.title")}</EmptyTitle>
          <EmptyDescription>{t("tools.myProtocols.signedOut.description")}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <SignInButton mode="modal">
            <Button variant="outline">{t("tools.myProtocols.signedOut.action")}</Button>
          </SignInButton>
        </EmptyContent>
      </Empty>
    </div>
  );
}

function Spinner() {
  const { t } = useTranslation();

  return (
    <div
      role="status"
      className="text-muted-foreground flex min-h-[60vh] items-center justify-center"
    >
      <Loader2 className="size-8 animate-spin" aria-hidden />
      <span className="sr-only">{t("common.loading")}</span>
    </div>
  );
}
