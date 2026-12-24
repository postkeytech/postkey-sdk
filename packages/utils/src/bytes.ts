import { PostkeyError } from "./errors.js";

export type Hex = `0x${string}`;

const HEX = /^0x(?:[0-9a-f]{2})*$/i;

export function bytesToHex(bytes: Uint8Array): Hex {
  let out = "0x";
  for (const byte of bytes) out += byte.toString(16).padStart(2, "0");
  return out as Hex;
}

/** Strict: requires the 0x prefix and whole bytes, and rejects anything else. */
export function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  if (typeof hex !== "string" || !HEX.test(hex)) throw new PostkeyError("INVALID_INPUT", "Expected a 0x-prefixed hex string with whole bytes");
  const out = new Uint8Array((hex.length - 2) / 2);
  for (let i = 0; i < out.length; i++) out[i] = Number.parseInt(hex.slice(2 + i * 2, 4 + i * 2), 16);
  return out;
}

export function utf8ToBytes(text: string): Uint8Array<ArrayBuffer> {
  if (typeof text !== "string") throw new PostkeyError("INVALID_INPUT", "Expected a string");
  return Uint8Array.from(new TextEncoder().encode(text));
}

export function concatBytes(...parts: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((length, part) => length + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/** For public values such as addresses and public keys. Not constant-time: do not use it on secrets. */
export function equalPublicBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((byte, i) => byte === b[i]);
}
