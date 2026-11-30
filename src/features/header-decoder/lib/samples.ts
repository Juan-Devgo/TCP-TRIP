/**
 * What «Cargar ejemplo» cycles through: a builder example protocol with a
 * sequence that shows one case of the decoder each — valid, with a payload,
 * too short, and with an enumeration code nobody defined.
 */

export type DecoderSample = {
  /** An id of `PROTOCOL_EXAMPLES`. */
  protocolId: string;
  hex: string;
};

export const DECODER_SAMPLES: DecoderSample[] = [
  // The RFC 791 header the checksum tool also uses: valid as it stands.
  { protocolId: "ipv4", hex: "45 00 00 3c 1c 46 40 00 40 06 b1 e6 ac 10 0a 63 ac 10 0a 0c" },
  // A UDP header followed by four bytes of data.
  { protocolId: "udp", hex: "c0 00 00 35 00 0c 00 00 de ad be ef" },
  // An Ethernet header cut in the middle of the source MAC.
  { protocolId: "ethernet", hex: "ff ff ff ff ff ff 00 1a 2b" },
  // Protocol 47 (GRE) is not among the codes the example defines.
  { protocolId: "ipv4", hex: "45 00 00 3c 1c 46 40 00 40 2f 00 00 ac 10 0a 63 ac 10 0a 0c" },
];
