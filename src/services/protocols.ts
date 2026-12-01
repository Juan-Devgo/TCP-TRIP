/**
 * Client for the protocols API — the contract the builder codes against.
 *
 * Every call goes to `src/api/protocols.ts` and reads the `ok`/`fail` envelope
 * from `src/api/http.ts`. Ownership is not decided here: the request carries a
 * Clerk session token and the server resolves the user from it, so this module
 * never sends, and never needs to know, a user id.
 *
 * TanStack Query sits on top of these functions (`useProtocols`, keyed on
 * `protocolKeys.all`): the builder, `Mis Protocolos` and the encoder and
 * decoder all read and invalidate the same library.
 */

import { useQuery } from "@tanstack/react-query";

// Type-only: the document format is shared by every protocol tool.
import type { ProtocolDocument } from "@/lib/protocols/document";
import { SHARED_PROTOCOL_PREFIX } from "@/lib/protocols/contract";

/**
 * Query keys of the protocol library. Whatever writes to it (the builder's
 * save, «Añadir a mis protocolos») invalidates `all`, and every tool reading
 * the library refetches — across tabs, with no message passing.
 */
export const protocolKeys = {
  all: ["protocols"] as const,
};

/** The store is real now: a save survives a reload. */
export const PROTOCOLS_PERSISTED = true;

export type StoredProtocol = {
  id: string;
  document: ProtocolDocument;
  /** ISO timestamps, as the API returns them. */
  createdAt: string;
  updatedAt: string;
  /** Set once the protocol has been shared; `null` until then. */
  shareId: string | null;
  /** Made by «Añadir a mis protocolos» from somebody else's share link. */
  copied: boolean;
};

/** What «Añadir a mis protocolos» did with a share link. */
export type CopyOutcome = "copied" | "existing" | "own";

/**
 * Thrown by every call below, carrying the HTTP status so the UI can tell the
 * cases apart — 401 asks the user to sign in, 404 means it is gone.
 */
export class ProtocolApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ProtocolApiError";
  }

  /** The user is signed out (or the session expired mid-session). */
  get isUnauthenticated(): boolean {
    return this.status === 401;
  }
}

/**
 * `ClerkProvider` mounts the instance on `window`, which is how a plain module
 * reaches the session. A same-origin session cookie would also authenticate the
 * request, but the header is deterministic and needs no handshake.
 */
async function authHeaders(): Promise<HeadersInit> {
  const token = await window.Clerk?.session?.getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      ...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
      ...(await authHeaders()),
      ...init.headers,
    },
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      error?: { message?: string };
    } | null;
    throw new ProtocolApiError(
      response.status,
      body?.error?.message ?? `Request failed with ${response.status}`,
    );
  }

  return (await response.json()) as T;
}

/**
 * Creates or replaces a protocol. `id` is the one a previous save returned:
 * passing it updates in place, omitting it mints a new record.
 */
export async function saveProtocol(
  document: ProtocolDocument,
  id?: string,
): Promise<StoredProtocol> {
  return request<StoredProtocol>(id ? `/api/protocols/${id}` : "/api/protocols", {
    method: id ? "PUT" : "POST",
    body: JSON.stringify({ document }),
  });
}

/** What `Mis Protocolos` lists, most recently touched first. */
export async function listProtocols(): Promise<StoredProtocol[]> {
  return request<StoredProtocol[]>("/api/protocols");
}

/**
 * The caller's library through the query cache — what the encoder and the
 * decoder pick from. `enabled` is false while signed out: there is no library
 * to ask for, and a 401 is not worth a request.
 */
export function useProtocols(enabled: boolean) {
  return useQuery({ queryKey: protocolKeys.all, queryFn: listProtocols, enabled });
}

export async function getProtocol(id: string): Promise<StoredProtocol | null> {
  try {
    return await request<StoredProtocol>(`/api/protocols/${id}`);
  } catch (error) {
    // "Not there" and "not yours" are the same answer, and neither is a fault.
    if (error instanceof ProtocolApiError && error.status === 404) return null;
    throw error;
  }
}

export async function deleteProtocol(id: string): Promise<void> {
  await request(`/api/protocols/${id}`, { method: "DELETE" });
}

/**
 * Mints (or reuses) the read-only share id of a saved protocol. Sharing an
 * unsaved protocol is not a thing: there would be nothing behind the link.
 */
export async function shareProtocol(id: string): Promise<string> {
  const { shareId } = await request<{ shareId: string }>(
    `/api/protocols/${id}/share`,
    { method: "POST" },
  );
  return shareId;
}

/** What a share link points at — the page `src/app.tsx` routes to. */
export function protocolShareUrl(shareId: string): string {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return `${origin}${SHARED_PROTOCOL_PREFIX}${shareId}`;
}

/** The public read behind a share link. No session: that is the point of it. */
export async function getSharedProtocol(
  shareId: string,
): Promise<{ name: string; document: ProtocolDocument } | null> {
  const response = await fetch(`/api/shared/protocols/${shareId}`);
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new ProtocolApiError(response.status, `Request failed with ${response.status}`);
  }

  return (await response.json()) as { name: string; document: ProtocolDocument };
}

/**
 * «Añadir a mis protocolos»: copies the protocol behind a share link into the
 * caller's library. Copying the same link twice returns the first copy, and a
 * link to the caller's own protocol copies nothing — `outcome` says which.
 */
export async function copySharedProtocol(
  shareId: string,
): Promise<{ outcome: CopyOutcome; protocol: StoredProtocol }> {
  return request<{ outcome: CopyOutcome; protocol: StoredProtocol }>(
    `/api/shared/protocols/${encodeURIComponent(shareId)}/copy`,
    { method: "POST" },
  );
}
