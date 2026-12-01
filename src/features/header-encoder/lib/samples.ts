/**
 * What «Cargar ejemplo» cycles through: a builder example protocol and a
 * realistic header for it. The form is filled by decoding the sequence, so a
 * sample is checked by the same rules as a paste.
 */

export type EncoderSample = {
  /** An id of `PROTOCOL_EXAMPLES`. */
  protocolId: string;
  hex: string;
};

export const ENCODER_SAMPLES: EncoderSample[] = [
  // A DNS query header: ephemeral port 49152 to port 53, 12 bytes in all.
  { protocolId: "udp", hex: "c0 00 00 35 00 0c 00 00" },
  // The RFC 791 header the checksum tool also uses.
  { protocolId: "ipv4", hex: "45 00 00 3c 1c 46 40 00 40 06 b1 e6 ac 10 0a 63 ac 10 0a 0c" },
  // A broadcast frame carrying IPv4.
  { protocolId: "ethernet", hex: "ff ff ff ff ff ff 00 1a 2b 3c 4d 5e 08 00" },
];
