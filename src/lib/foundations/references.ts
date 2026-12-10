import { documentRef, rfc, type RfcLocator } from "@/lib/foundations/contract";

/**
 * The documents more than one tool cites, named once so a title is never
 * spelled two ways. A tool that cites something only it uses may call
 * `rfc()` / `documentRef()` directly in its own `foundation.ts`.
 *
 * The page numbers are where an old, plain-text RFC starts a section that has
 * no anchor of its own (checked against rfc-editor.org): the link then opens
 * that page instead of the top of the document.
 */
export const RFC = {
  ascii: (locator?: RfcLocator) => rfc(20, "ASCII format for Network Interchange", locator),
  ip: (locator?: RfcLocator) => rfc(791, "Internet Protocol", locator),
  /** RFC 791, Appendix B — Data Transmission Order (no anchor: page 39). */
  ipTransmissionOrder: () =>
    rfc(791, "Internet Protocol", { appendix: "B", page: 39 }),
  subnetting: (locator?: RfcLocator) =>
    rfc(950, "Internet Standard Subnetting Procedure", locator),
  checksum: (locator?: RfcLocator) =>
    rfc(1071, "Computing the Internet Checksum", locator),
  hostRequirements: (locator?: RfcLocator) =>
    rfc(1122, "Requirements for Internet Hosts -- Communication Layers", locator),
  utf8: (locator?: RfcLocator) =>
    rfc(3629, "UTF-8, a transformation format of ISO 10646", locator),
  cidr: (locator?: RfcLocator) =>
    rfc(
      4632,
      "Classless Inter-domain Routing (CIDR): The Internet Address Assignment and Aggregation Plan",
      locator,
    ),
  dataEncodings: (locator?: RfcLocator) =>
    rfc(4648, "The Base16, Base32, and Base64 Data Encodings", locator),
  sha: (locator?: RfcLocator) =>
    rfc(6234, "US Secure Hash Algorithms (SHA and SHA-based HMAC and HKDF)", locator),
  ports: (locator?: RfcLocator) =>
    rfc(
      6335,
      "Internet Assigned Numbers Authority (IANA) Procedures for the Management of the Service Name and Transport Protocol Port Number Registry",
      locator,
    ),
  tcp: (locator?: RfcLocator) => rfc(9293, "Transmission Control Protocol (TCP)", locator),
  ieee802: (locator?: RfcLocator) =>
    rfc(
      9542,
      "IANA Considerations and IETF Protocol and Documentation Usage for IEEE 802 Parameters",
      locator,
    ),
} as const;

export const DOCUMENTS = {
  fips1804: documentRef(
    "FIPS 180-4 — Secure Hash Standard (SHS)",
    "https://csrc.nist.gov/pubs/fips/180-4/upd1/final",
  ),
  unicode: documentRef("The Unicode Standard", "https://www.unicode.org/versions/latest/"),
  unicodeLatin1: documentRef(
    "Unicode — Latin-1 Supplement (U+0080–U+00FF)",
    "https://www.unicode.org/charts/PDF/U0080.pdf",
  ),
  ianaProtocolNumbers: documentRef(
    "IANA — Assigned Internet Protocol Numbers",
    "https://www.iana.org/assignments/protocol-numbers/protocol-numbers.xhtml",
  ),
  ianaPorts: documentRef(
    "IANA — Service Name and Transport Protocol Port Number Registry",
    "https://www.iana.org/assignments/service-names-port-numbers/service-names-port-numbers.xhtml",
  ),
} as const;
