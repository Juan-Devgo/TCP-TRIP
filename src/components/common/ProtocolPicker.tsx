import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { SignInButton, useAuth } from "@clerk/clerk-react";
import { FolderOpen, Hammer, TriangleAlert } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { fromProtocolDocument } from "@/lib/protocols/document";
import { buildExampleProtocol, PROTOCOL_EXAMPLES } from "@/lib/protocols/examples";
import { totalBits, type Protocol } from "@/lib/protocols/model";
import { useProtocols, type StoredProtocol } from "@/services/protocols";

/** Where the builder lives: the empty library points there. */
const BUILDER_PATH = "/generic-protocol/new";

/**
 * What the encoder or the decoder is working on: one of the caller's saved
 * protocols, or a builder example the «Cargar ejemplo» action put there for a
 * while. Examples are never part of the library — they are not anyone's.
 */
export type ProtocolChoice = { kind: "saved"; id: string } | { kind: "example"; id: string };

function choiceKey(choice: ProtocolChoice): string {
  return `${choice.kind}:${choice.id}`;
}

function parseChoiceKey(key: string): ProtocolChoice | null {
  const [kind, ...rest] = key.split(":");
  const id = rest.join(":");
  if (id === "") return null;
  if (kind === "saved" || kind === "example") return { kind, id };
  return null;
}

/**
 * The protocol behind a choice, or `null` while it is loading, signed out, or
 * gone (a saved protocol deleted in another tab).
 */
export function useChosenProtocol(choice: ProtocolChoice | null): Protocol | null {
  const { t } = useTranslation();
  const { isSignedIn } = useAuth();
  const library = useProtocols(isSignedIn === true);

  if (!choice) return null;

  if (choice.kind === "example") {
    const example = PROTOCOL_EXAMPLES.find((candidate) => candidate.id === choice.id);
    return example ? buildExampleProtocol(example, t) : null;
  }

  const saved = library.data?.find((protocol) => protocol.id === choice.id);
  return saved ? fromProtocolDocument(saved.document) : null;
}

/**
 * The selector both protocol tools start with: the caller's library — their
 * own protocols and the copies they added from a share link — and nothing
 * else. Signed out, empty, loading and failed each say what to do next.
 */
export function ProtocolPicker({
  value,
  onChange,
}: {
  value: ProtocolChoice | null;
  onChange: (choice: ProtocolChoice | null) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const { isLoaded, isSignedIn } = useAuth();
  const library = useProtocols(isSignedIn === true);

  if (!isLoaded) return <Skeleton className="h-9 w-full" />;

  const example =
    value?.kind === "example"
      ? PROTOCOL_EXAMPLES.find((candidate) => candidate.id === value.id)
      : undefined;
  const protocols: StoredProtocol[] = library.data ?? [];

  if (!isSignedIn && !example) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FolderOpen />
          </EmptyMedia>
          <EmptyTitle>{t("tools.protocolTools.picker.signedOut.title")}</EmptyTitle>
          <EmptyDescription>
            {t("tools.protocolTools.picker.signedOut.description")}
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <SignInButton mode="modal">
            <Button variant="outline">{t("tools.protocolTools.picker.signedOut.action")}</Button>
          </SignInButton>
        </EmptyContent>
      </Empty>
    );
  }

  if (isSignedIn && library.isPending) return <Skeleton className="h-9 w-full" />;

  if (isSignedIn && library.isError) {
    return (
      <Alert variant="destructive">
        <TriangleAlert />
        <AlertDescription>{t("tools.protocolTools.picker.error")}</AlertDescription>
      </Alert>
    );
  }

  if (protocols.length === 0 && !example) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FolderOpen />
          </EmptyMedia>
          <EmptyTitle>{t("tools.protocolTools.picker.empty.title")}</EmptyTitle>
          <EmptyDescription>{t("tools.protocolTools.picker.empty.description")}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button variant="outline" nativeButton={false} render={<Link to={BUILDER_PATH} />}>
            <Hammer />
            {t("tools.protocolTools.picker.empty.action")}
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  const items = [
    { label: t("tools.protocolTools.picker.placeholder"), value: null },
    ...(example
      ? [
          {
            label: t("tools.protocolTools.picker.example", {
              name: t(`tools.protocolBuilder.examples.${example.id}.name`),
            }),
            value: choiceKey({ kind: "example", id: example.id }),
          },
        ]
      : []),
    ...protocols.map((protocol) => ({
      label: protocol.document.name,
      value: choiceKey({ kind: "saved", id: protocol.id }),
    })),
  ];

  const bitsOf = (protocol: StoredProtocol) =>
    totalBits(fromProtocolDocument(protocol.document));

  return (
    <Field>
      <FieldLabel htmlFor={id}>{t("tools.protocolTools.picker.label")}</FieldLabel>
      <Select
        items={items}
        value={value ? choiceKey(value) : null}
        onValueChange={(next) => onChange(typeof next === "string" ? parseChoiceKey(next) : null)}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {example && (
            <SelectItem value={choiceKey({ kind: "example", id: example.id })}>
              {t("tools.protocolTools.picker.example", {
                name: t(`tools.protocolBuilder.examples.${example.id}.name`),
              })}
            </SelectItem>
          )}
          {protocols.map((protocol) => (
            <SelectItem key={protocol.id} value={choiceKey({ kind: "saved", id: protocol.id })}>
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate">{protocol.document.name}</span>
                <span className="shrink-0 font-mono text-xs text-muted-foreground">
                  {t("tools.protocolBuilder.field.bits", { count: bitsOf(protocol) })}
                </span>
                {protocol.copied && (
                  <Badge variant="outline" className="shrink-0">
                    {t("tools.protocolTools.picker.copy")}
                  </Badge>
                )}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}
