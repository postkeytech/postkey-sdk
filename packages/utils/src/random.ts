import { PostkeyError } from "./errors.js";

/** WebCrypto's limit for one getRandomValues call. */
const MAX_CHUNK = 65_536;

/** Random bytes from the platform's secure generator. Throws if there is none; there is no weaker fallback. */
export function randomBytes(length: number): Uint8Array<ArrayBuffer> {
  if (!Number.isSafeInteger(length) || length < 1) throw new PostkeyError("INVALID_INPUT", "Length must be a positive integer");
  const source = globalThis.crypto;
  if (typeof source?.getRandomValues !== "function") throw new PostkeyError("UNSUPPORTED_ENVIRONMENT", "No secure random generator is available");
  const out = new Uint8Array(length);
  for (let i = 0; i < length; i += MAX_CHUNK) source.getRandomValues(out.subarray(i, i + MAX_CHUNK));
  return out;
}
