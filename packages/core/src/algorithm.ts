/** Facts about an algorithm. Safe to show, log and serialise. */
export interface AlgorithmInfo {
  /** Lowercase words joined by hyphens, such as "ml-dsa-65". */
  readonly id: string;
  /** The specification it follows, such as "FIPS 204". */
  readonly standard: string;
  /** A hybrid combines a classical and a post-quantum signature, and is valid only when both are. */
  readonly kind: "post-quantum" | "hybrid";
  /** Experimental algorithms must be allowed explicitly when they are registered. */
  readonly status: "stable" | "experimental";
  /** NIST security category of the post-quantum part. */
  readonly securityCategory: 1 | 2 | 3 | 4 | 5;
  readonly publicKeyLength: number;
  /** Signature size in bytes. The two are equal when the size is fixed. */
  readonly signatureLength: { readonly min: number; readonly max: number };
  /** Private key formats that can be imported, with their exact size in bytes. Empty when import is unsupported. */
  readonly privateKeyFormats: Readonly<Record<string, number>>;
  /** Whether signatures can be bound to a context, as in FIPS 204 and FIPS 205. */
  readonly supportsContext: boolean;
}

export interface SignatureOptions {
  /** Binds a signature to one purpose, so it is invalid anywhere else. At most 255 bytes. Empty means none. */
  readonly context?: Uint8Array | undefined;
}

export interface PrivateKeyInput {
  /** One of the algorithm's `privateKeyFormats`. */
  readonly format: string;
  readonly bytes: Uint8Array;
}

/**
 * A private key that can be used but not read.
 * The same shape fits a key in memory, a non-extractable WebCrypto key and a hardware device.
 */
export interface Signer {
  readonly algorithm: string;
  readonly publicKey: Uint8Array;
  sign(message: Uint8Array, options?: SignatureOptions): Promise<Uint8Array>;
}

/**
 * What an adapter implements. Adapters wrap an existing implementation and never contain an algorithm of their own.
 * The registry checks every input and output, so an adapter receives arguments of the right type and size.
 */
export interface SignatureAlgorithm {
  readonly info: AlgorithmInfo;
  generateKey(): Promise<Signer>;
  /** `input.bytes` is a temporary copy that is wiped when this settles. An adapter that needs it later must copy it. */
  importKey(input: PrivateKeyInput): Promise<Signer>;
  /** Resolves to false for any invalid signature, including a malformed one. */
  verify(publicKey: Uint8Array, message: Uint8Array, signature: Uint8Array, options?: SignatureOptions): Promise<boolean>;
}
