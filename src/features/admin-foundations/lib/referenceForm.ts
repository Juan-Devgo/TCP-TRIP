/**
 * A reference as the admin types it: every field a string, so a half-written
 * number is not lost on the way. `toReference` turns it into the stored shape
 * or names, as an i18n key, the first thing that stops it — the same rules the
 * server applies, in the admin's language instead of the server's.
 */

import {
  MAX_REFERENCE_TITLE_LENGTH,
  MAX_REFERENCE_URL_LENGTH,
  MAX_RFC_NUMBER,
  MAX_RFC_PAGE,
  type FoundationReference,
} from "@/lib/foundations/contract";

export type Locator = "none" | "section" | "appendix";

export type ReferenceForm = {
  kind: "rfc" | "document";
  rfc: string;
  title: string;
  locator: Locator;
  locatorValue: string;
  page: string;
  url: string;
};

export type ReferenceFormResult =
  | { ok: true; reference: FoundationReference }
  | { ok: false; error: ReferenceFormError };

export type ReferenceFormError =
  | "rfcNumber"
  | "title"
  | "section"
  | "appendix"
  | "page"
  | "url";

const SECTION_PATTERN = /^\d+(\.\d+)*$/;
const APPENDIX_PATTERN = /^[A-Z](\.\d+)*$/;
const INTEGER_PATTERN = /^\d+$/;

export function blankReferenceForm(): ReferenceForm {
  return {
    kind: "rfc",
    rfc: "",
    title: "",
    locator: "section",
    locatorValue: "",
    page: "",
    url: "https://",
  };
}

export function toReferenceForm(reference: FoundationReference): ReferenceForm {
  if (reference.kind === "document") {
    return { ...blankReferenceForm(), kind: "document", title: reference.title, url: reference.url };
  }

  const locator: Locator =
    reference.section !== undefined
      ? "section"
      : reference.appendix !== undefined
        ? "appendix"
        : "none";

  return {
    kind: "rfc",
    rfc: String(reference.rfc),
    title: reference.title,
    locator,
    locatorValue: reference.section ?? reference.appendix ?? "",
    page: reference.page === undefined ? "" : String(reference.page),
    url: "https://",
  };
}

function integer(value: string, max: number): number | null {
  const trimmed = value.trim();
  if (!INTEGER_PATTERN.test(trimmed)) return null;
  const number = Number(trimmed);
  return number >= 1 && number <= max ? number : null;
}

export function toReference(form: ReferenceForm): ReferenceFormResult {
  const title = form.title.trim();
  if (title === "" || title.length > MAX_REFERENCE_TITLE_LENGTH) {
    return { ok: false, error: "title" };
  }

  if (form.kind === "document") {
    const url = form.url.trim();
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:" || url.length > MAX_REFERENCE_URL_LENGTH) {
        return { ok: false, error: "url" };
      }
    } catch {
      return { ok: false, error: "url" };
    }
    return { ok: true, reference: { kind: "document", title, url } };
  }

  const rfc = integer(form.rfc, MAX_RFC_NUMBER);
  if (rfc === null) return { ok: false, error: "rfcNumber" };

  let page: number | undefined;
  if (form.page.trim() !== "") {
    const parsed = integer(form.page, MAX_RFC_PAGE);
    if (parsed === null) return { ok: false, error: "page" };
    page = parsed;
  }

  const value = form.locatorValue.trim();
  const base = { kind: "rfc" as const, rfc, title };
  let reference: FoundationReference;

  if (form.locator === "section") {
    if (!SECTION_PATTERN.test(value)) return { ok: false, error: "section" };
    reference = { ...base, section: value };
  } else if (form.locator === "appendix") {
    const appendix = value.toUpperCase();
    if (!APPENDIX_PATTERN.test(appendix)) return { ok: false, error: "appendix" };
    reference = { ...base, appendix };
  } else {
    reference = base;
  }

  return { ok: true, reference: page === undefined ? reference : { ...reference, page } };
}
