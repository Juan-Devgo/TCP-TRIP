/**
 * Public surface of the hash calculator feature. Everything outside this
 * folder imports from here — `components/` and `lib/` are internals of the
 * feature. It has no exercise generator: a SHA digest cannot be practised by
 * hand.
 */
export { HashCalculator } from "./components/HashCalculator";
