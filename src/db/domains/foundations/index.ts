/**
 * The theoretical foundations domain — published versions and the shared
 * draft. Routes import this barrel; the DAO and the query strings are internals.
 */
export { FoundationsRepository } from "@/db/domains/foundations/foundations.repository";
export type {
  DraftWriteResult,
  FoundationRefusal,
  Publisher,
  PublishResult,
} from "@/db/domains/foundations/foundations.repository";
