import { describe, expect, test } from "bun:test";

import {
  blankReferenceForm,
  toReference,
  toReferenceForm,
  type ReferenceForm,
} from "@/features/admin-foundations/lib/referenceForm";
import { documentRef, rfc } from "@/lib/foundations/contract";

function form(overrides: Partial<ReferenceForm>): ReferenceForm {
  return { ...blankReferenceForm(), ...overrides };
}

describe("toReference", () => {
  test("builds an RFC section, appendix with page, or whole document", () => {
    expect(toReference(form({ rfc: "791", title: "Internet Protocol", locatorValue: "3.1" }))).toEqual({
      ok: true,
      reference: rfc(791, "Internet Protocol", { section: "3.1" }),
    });
    expect(
      toReference(
        form({ rfc: "791", title: "IP", locator: "appendix", locatorValue: "b", page: "39" }),
      ),
    ).toEqual({ ok: true, reference: rfc(791, "IP", { appendix: "B", page: 39 }) });
    expect(toReference(form({ rfc: "950", title: "Subnetting", locator: "none" }))).toEqual({
      ok: true,
      reference: rfc(950, "Subnetting"),
    });
  });

  test("builds another document over https only", () => {
    expect(
      toReference(form({ kind: "document", title: "FIPS 180-4", url: "https://csrc.nist.gov/x" })),
    ).toEqual({ ok: true, reference: documentRef("FIPS 180-4", "https://csrc.nist.gov/x") });
    expect(toReference(form({ kind: "document", title: "X", url: "http://x.org" }))).toEqual({
      ok: false,
      error: "url",
    });
  });

  test.each([
    [{ rfc: "", title: "IP", locatorValue: "3.1" }, "rfcNumber"],
    [{ rfc: "7x", title: "IP", locatorValue: "3.1" }, "rfcNumber"],
    [{ rfc: "791", title: " ", locatorValue: "3.1" }, "title"],
    [{ rfc: "791", title: "IP", locatorValue: "3." }, "section"],
    [{ rfc: "791", title: "IP", locator: "appendix" as const, locatorValue: "12" }, "appendix"],
    [{ rfc: "791", title: "IP", locatorValue: "3.1", page: "0" }, "page"],
  ])("names the first problem of %o", (overrides, error) => {
    expect(toReference(form(overrides))).toEqual({ ok: false, error } as never);
  });

  test("round-trips a stored reference", () => {
    const reference = rfc(1122, "Host Requirements", { section: "3.2.1.3", page: 30 });
    expect(toReference(toReferenceForm(reference))).toEqual({ ok: true, reference });
  });
});
