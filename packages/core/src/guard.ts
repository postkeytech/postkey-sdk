import { PostkeyError } from "@postkey/utils";
import type { AlgorithmInfo, SignatureAlgorithm, SignatureOptions, Signer } from "./algorithm.js";

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_CONTEXT = 255;

const invalid = (message: string): PostkeyError => new PostkeyError("INVALID_INPUT", message);
const isSize = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) > 0;

/** Copies the bytes, so a caller or adapter cannot change them after they were checked. */
function copyBytes(value: unknown, name: string): Uint8Array<ArrayBuffer> {
  // Not instanceof, which rejects a Uint8Array from another realm such as an iframe.
  if (!ArrayBuffer.isView(value) || Object.prototype.toString.call(value) !== "[object Uint8Array]") throw invalid(`${name} must be a Uint8Array`);
  return new Uint8Array(value as Uint8Array);
}

function copyInfo(info: AlgorithmInfo): AlgorithmInfo {
  if (typeof info !== "object" || info === null) throw invalid("Algorithm info is missing");
  const { id, standard, kind, status, securityCategory, publicKeyLength, signatureLength, privateKeyFormats, supportsContext } = info;
  if (typeof id !== "string" || !ID.test(id)) throw invalid("Algorithm id must be lowercase words joined by hyphens");
  if (typeof standard !== "string" || standard === "") throw invalid(`${id}: standard is missing`);
  if (kind !== "post-quantum" && kind !== "hybrid") throw invalid(`${id}: kind must be "post-quantum" or "hybrid"`);
  if (status !== "stable" && status !== "experimental") throw invalid(`${id}: status must be "stable" or "experimental"`);
  if (![1, 2, 3, 4, 5].includes(securityCategory)) throw invalid(`${id}: securityCategory must be 1 to 5`);
  if (!isSize(publicKeyLength)) throw invalid(`${id}: publicKeyLength must be a positive integer`);
  const min = signatureLength?.min;
  const max = signatureLength?.max;
  if (!isSize(min) || !isSize(max) || min > max) throw invalid(`${id}: signatureLength is invalid`);
  if (typeof privateKeyFormats !== "object" || privateKeyFormats === null) throw invalid(`${id}: privateKeyFormats is missing`);
  const formats = { ...privateKeyFormats };
  if (!Object.values(formats).every(isSize)) throw invalid(`${id}: private key sizes must be positive integers`);
  if (typeof supportsContext !== "boolean") throw invalid(`${id}: supportsContext must be a boolean`);
  return Object.freeze({
    id, standard, kind, status, securityCategory, publicKeyLength,
    signatureLength: Object.freeze({ min, max }),
    privateKeyFormats: Object.freeze(formats),
    supportsContext,
  });
}

/**
 * Wraps an adapter so that a mistake in it, or in the code calling it, is an error and never a weak result.
 * Only the documented members come through, so a key an adapter leaves on its signer stays unreachable.
 */
export function guardAlgorithm(adapter: SignatureAlgorithm): SignatureAlgorithm {
  if (typeof adapter !== "object" || adapter === null) throw invalid("Algorithm must be an object");
  const info = copyInfo(adapter.info);
  for (const method of ["generateKey", "importKey", "verify"] as const) {
    if (typeof adapter[method] !== "function") throw invalid(`${info.id}: ${method}() is missing`);
  }

  const failure = (problem: string): PostkeyError => new PostkeyError("ALGORITHM_FAILURE", `${info.id}: ${problem}`);

  /** Third-party errors can quote their input, so the original is dropped: it might contain a key. */
  async function run<T>(operation: string, task: () => Promise<T>): Promise<T> {
    try {
      return await task();
    } catch (error) {
      if (error instanceof PostkeyError) throw error;
      throw failure(`${operation} failed`);
    }
  }

  function output(value: unknown, name: string, min: number, max: number): Uint8Array<ArrayBuffer> {
    let bytes: Uint8Array<ArrayBuffer>;
    try {
      bytes = copyBytes(value, name);
    } catch {
      throw failure(`the adapter returned an invalid ${name}`);
    }
    if (bytes.length < min || bytes.length > max) throw failure(`the adapter returned a ${name} of the wrong size`);
    return bytes;
  }

  function readOptions(options: SignatureOptions | undefined): SignatureOptions {
    if (options?.context === undefined) return {};
    const context = copyBytes(options.context, "context");
    if (context.length === 0) return {};
    if (context.length > MAX_CONTEXT) throw invalid(`context must be at most ${MAX_CONTEXT} bytes`);
    // Ignoring it would produce a signature that is valid where the caller meant it not to be.
    if (!info.supportsContext) throw invalid(`${info.id} does not support a context`);
    return { context };
  }

  function guardSigner(signer: Signer): Signer {
    if (typeof signer?.sign !== "function") throw failure("the adapter returned an invalid signer");
    if (signer.algorithm !== info.id) throw failure("the adapter returned a signer for another algorithm");
    const publicKey = output(signer.publicKey, "public key", info.publicKeyLength, info.publicKeyLength);
    return Object.freeze({
      algorithm: info.id,
      get publicKey() {
        return publicKey.slice();
      },
      async sign(message: Uint8Array, options?: SignatureOptions) {
        const input = copyBytes(message, "message");
        const checked = readOptions(options);
        const signature = await run("signing", () => signer.sign(input, checked));
        return output(signature, "signature", info.signatureLength.min, info.signatureLength.max);
      },
    });
  }

  return Object.freeze<SignatureAlgorithm>({
    info,
    async generateKey() {
      return guardSigner(await run("key generation", () => adapter.generateKey()));
    },
    async importKey(input) {
      const format = input?.format;
      if (typeof format !== "string" || !Object.hasOwn(info.privateKeyFormats, format)) throw invalid(`${info.id}: unsupported private key format`);
      const bytes = copyBytes(input.bytes, "private key");
      try {
        if (bytes.length !== info.privateKeyFormats[format]) throw invalid(`${info.id}: private key has the wrong size for its format`);
        return guardSigner(await run("key import", () => adapter.importKey({ format, bytes })));
      } finally {
        bytes.fill(0);
      }
    },
    async verify(publicKey, message, signature, options) {
      const key = copyBytes(publicKey, "public key");
      const input = copyBytes(message, "message");
      const candidate = copyBytes(signature, "signature");
      const checked = readOptions(options);
      if (key.length !== info.publicKeyLength) throw invalid(`${info.id}: public key has the wrong size`);
      if (candidate.length < info.signatureLength.min || candidate.length > info.signatureLength.max) return false;
      const result: unknown = await run("verification", () => adapter.verify(key, input, candidate, checked));
      // A truthy value that is not true must never count as a valid signature.
      if (typeof result !== "boolean") throw failure("the adapter returned an invalid verification result");
      return result;
    },
  });
}
