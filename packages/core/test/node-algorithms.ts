import { createPrivateKey, createPublicKey, generateKeyPairSync, sign, verify, type KeyObject } from "node:crypto";
import type { AlgorithmInfo, SignatureAlgorithm, Signer } from "@postkey/core";

/**
 * Test-only adapters over the real signatures built into Node.js. Nothing here is published.
 * Ed25519 runs on every supported Node.js version, so it exercises the registry everywhere; it is not post-quantum.
 * ML-DSA-65 needs OpenSSL 3.5, and proves the contract fits a real post-quantum algorithm.
 */
export const hasMlDsa = (() => {
  try {
    generateKeyPairSync("ml-dsa-65" as never);
    return true;
  } catch {
    return false;
  }
})();

function nodeAlgorithm(info: AlgorithmInfo, type: string, jwk: { base: object; publicKey: string }): SignatureAlgorithm {
  const withContext = (key: KeyObject, context?: Uint8Array) => (context ? { key, context } : key) as KeyObject;
  const exportPublic = (key: KeyObject) => new Uint8Array(Buffer.from((key.export({ format: "jwk" }) as Record<string, string>)[jwk.publicKey]!, "base64url"));
  const signer = (privateKey: KeyObject, publicKey: Uint8Array): Signer => ({
    algorithm: info.id,
    publicKey,
    sign: async (message, options) => new Uint8Array(sign(null, message, withContext(privateKey, options?.context))),
  });
  return {
    info,
    async generateKey() {
      const pair = generateKeyPairSync(type as "ed25519");
      return signer(pair.privateKey, exportPublic(pair.publicKey));
    },
    async importKey({ bytes }) {
      // PKCS#8 with the seed, so the public key is derived and never trusted from the caller.
      const prefix = Buffer.from(type === "ed25519" ? "302e020100300506032b657004220420" : "3034020100300b060960864801650304031204228020", "hex");
      const privateKey = createPrivateKey({ key: Buffer.concat([prefix, bytes]), format: "der", type: "pkcs8" });
      return signer(privateKey, exportPublic(createPublicKey(privateKey)));
    },
    async verify(publicKey, message, signature, options) {
      const key = createPublicKey({ key: { ...jwk.base, [jwk.publicKey]: Buffer.from(publicKey).toString("base64url") } as never, format: "jwk" });
      return verify(null, message, withContext(key, options?.context), signature);
    },
  };
}

export const ed25519 = nodeAlgorithm(
  {
    id: "test-ed25519", standard: "RFC 8032", kind: "hybrid", status: "stable", securityCategory: 1,
    publicKeyLength: 32, signatureLength: { min: 64, max: 64 }, privateKeyFormats: { seed: 32 }, supportsContext: false,
  },
  "ed25519",
  { base: { kty: "OKP", crv: "Ed25519" }, publicKey: "x" },
);

export const mlDsa65 = nodeAlgorithm(
  {
    id: "ml-dsa-65", standard: "FIPS 204", kind: "post-quantum", status: "stable", securityCategory: 3,
    publicKeyLength: 1952, signatureLength: { min: 3309, max: 3309 }, privateKeyFormats: { seed: 32 }, supportsContext: true,
  },
  "ml-dsa-65",
  { base: { kty: "AKP", alg: "ML-DSA-65" }, publicKey: "pub" },
);
