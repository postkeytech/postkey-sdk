import { runInNewContext } from "node:vm";
import { createAlgorithmRegistry, type AlgorithmInfo, type SignatureAlgorithm } from "@postkey/core";
import { PostkeyError, type PostkeyErrorCode, randomBytes, utf8ToBytes } from "@postkey/utils";
import { describe, expect, it } from "vitest";
import { ed25519, hasMlDsa, mlDsa65 } from "./node-algorithms.js";

const message = utf8ToBytes("transfer 1 ETH");
const code = (value: PostkeyErrorCode) => expect.objectContaining({ name: "PostkeyError", code: value });

function load(algorithm: SignatureAlgorithm = ed25519): SignatureAlgorithm {
  const registry = createAlgorithmRegistry();
  registry.registerAlgorithm(algorithm, { allowExperimental: true });
  return registry.getAlgorithm(algorithm.info.id);
}
const withInfo = (info: object): SignatureAlgorithm => ({ ...ed25519, info: { ...ed25519.info, ...info } as AlgorithmInfo });

describe("registry", () => {
  it("registers, finds and lists algorithms", () => {
    const registry = createAlgorithmRegistry();
    expect(registry.hasAlgorithm("test-ed25519")).toBe(false);
    registry.registerAlgorithm(ed25519);
    registry.registerAlgorithm(mlDsa65);
    expect(registry.hasAlgorithm("test-ed25519")).toBe(true);
    expect(registry.listAlgorithms().map(({ id }) => id)).toEqual(["test-ed25519", "ml-dsa-65"]);
    expect(registry.getAlgorithm("ml-dsa-65").info).toEqual(mlDsa65.info);
  });

  it("throws for an unknown algorithm", () => {
    const registry = createAlgorithmRegistry();
    for (const id of ["ml-dsa-65", "__proto__", "constructor"]) expect(() => registry.getAlgorithm(id)).toThrow(code("UNKNOWN_ALGORITHM"));
  });

  it("never replaces a registered algorithm", async () => {
    const registry = createAlgorithmRegistry();
    registry.registerAlgorithm(ed25519);
    expect(() => registry.registerAlgorithm({ ...ed25519, verify: async () => true })).toThrow(code("ALGORITHM_ALREADY_REGISTERED"));
    expect(await registry.getAlgorithm("test-ed25519").verify(randomBytes(32), message, randomBytes(64)).catch(() => false)).toBe(false);
  });

  it("lets a separate registry use another implementation under the same id", () => {
    createAlgorithmRegistry().registerAlgorithm(ed25519);
    expect(() => createAlgorithmRegistry().registerAlgorithm({ ...ed25519 })).not.toThrow();
  });

  it("requires consent for experimental algorithms", () => {
    const registry = createAlgorithmRegistry();
    const experimental = withInfo({ status: "experimental" });
    expect(() => registry.registerAlgorithm(experimental)).toThrow(code("EXPERIMENTAL_ALGORITHM"));
    expect(registry.hasAlgorithm("test-ed25519")).toBe(false);
    registry.registerAlgorithm(experimental, { allowExperimental: true });
    expect(registry.hasAlgorithm("test-ed25519")).toBe(true);
  });

  it.each([
    { id: "ML-DSA" }, { id: "" }, { id: "a--b" }, { id: "a\n" }, { standard: "" }, { kind: "classical" }, { status: "ok" },
    { securityCategory: 6 }, { publicKeyLength: 0 }, { publicKeyLength: 1.5 }, { signatureLength: { min: 2, max: 1 } }, { signatureLength: undefined },
    { privateKeyFormats: { seed: -1 } }, { privateKeyFormats: undefined }, { supportsContext: "no" },
  ])("rejects a definition with %j", (info) => {
    expect(() => load(withInfo(info))).toThrow(code("INVALID_INPUT"));
  });

  it("rejects an algorithm with a missing method", () => {
    expect(() => load({ ...ed25519, verify: undefined as never })).toThrow(code("INVALID_INPUT"));
    expect(() => load(null as never)).toThrow();
  });

  it("cannot be changed after registration", () => {
    const info = { ...ed25519.info, privateKeyFormats: { seed: 32 } };
    const algorithm = load({ ...ed25519, info });
    (info as { publicKeyLength: number }).publicKeyLength = 1;
    info.privateKeyFormats.seed = 1;
    expect(algorithm.info).toEqual(ed25519.info);
    expect(() => { (algorithm as { verify: unknown }).verify = async () => true; }).toThrow(TypeError);
    expect(() => { (algorithm.info.signatureLength as { min: number }).min = 0; }).toThrow(TypeError);
  });
});

describe.each([["Ed25519", ed25519, true], ["ML-DSA-65", mlDsa65, hasMlDsa]] as const)("real signatures: %s", (_name, adapter, available) => {
  it.skipIf(!available)("signs and verifies, and rejects anything altered", async () => {
    const algorithm = load(adapter);
    const signer = await algorithm.generateKey();
    const signature = await signer.sign(message);
    expect(await algorithm.verify(signer.publicKey, message, signature)).toBe(true);
    expect(await algorithm.verify(signer.publicKey, utf8ToBytes("transfer 9 ETH"), signature)).toBe(false);
    expect(await algorithm.verify((await algorithm.generateKey()).publicKey, message, signature)).toBe(false);
    const altered = signature.slice();
    altered[10]! ^= 1;
    expect(await algorithm.verify(signer.publicKey, message, altered)).toBe(false);
    expect(await algorithm.verify(signer.publicKey, message, signature.subarray(1))).toBe(false);
    expect(await algorithm.verify(signer.publicKey, message, new Uint8Array())).toBe(false);
  });

  it.skipIf(!available)("imports the same key from the same seed, and leaves the caller's copy alone", async () => {
    const algorithm = load(adapter);
    const seed = randomBytes(32);
    const original = seed.slice();
    const [a, b] = await Promise.all([1, 2].map(() => algorithm.importKey({ format: "seed", bytes: seed })));
    expect(a!.publicKey).toEqual(b!.publicKey);
    expect(seed).toEqual(original);
    expect(await algorithm.verify(b!.publicKey, message, await a!.sign(message))).toBe(true);
  });
});

describe("context", () => {
  it.skipIf(!hasMlDsa)("binds a real ML-DSA signature to one purpose", async () => {
    const algorithm = load(mlDsa65);
    const signer = await algorithm.generateKey();
    const login = { context: utf8ToBytes("login") };
    const signature = await signer.sign(message, login);
    expect(await algorithm.verify(signer.publicKey, message, signature, login)).toBe(true);
    expect(await algorithm.verify(signer.publicKey, message, signature, { context: utf8ToBytes("transfer") })).toBe(false);
    expect(await algorithm.verify(signer.publicKey, message, signature)).toBe(false);
    await expect(signer.sign(message, { context: new Uint8Array(256) })).rejects.toThrow(code("INVALID_INPUT"));
  });

  it("is refused, not ignored, when the algorithm has none", async () => {
    const algorithm = load();
    const signer = await algorithm.generateKey();
    const context = utf8ToBytes("login");
    await expect(signer.sign(message, { context })).rejects.toThrow(code("INVALID_INPUT"));
    await expect(algorithm.verify(signer.publicKey, message, new Uint8Array(64), { context })).rejects.toThrow(code("INVALID_INPUT"));
    expect(await signer.sign(message, { context: new Uint8Array() })).toHaveLength(64);
  });
});

describe("inputs", () => {
  it("accepts bytes from another realm and rejects anything else", async () => {
    const signer = await load().generateKey();
    expect(await signer.sign(runInNewContext("new Uint8Array(3)") as Uint8Array)).toHaveLength(64);
    for (const bad of ["text", [1, 2], new Uint16Array(2), new ArrayBuffer(2), null, undefined, { [Symbol.toStringTag]: "Uint8Array" }]) {
      await expect(signer.sign(bad as never)).rejects.toThrow(code("INVALID_INPUT"));
    }
  });

  it("rejects private keys of the wrong size or format", async () => {
    const algorithm = load();
    await expect(algorithm.importKey({ format: "seed", bytes: new Uint8Array(31) })).rejects.toThrow(code("INVALID_INPUT"));
    for (const format of ["raw", "constructor", undefined]) {
      await expect(algorithm.importKey({ format: format as string, bytes: new Uint8Array(32) })).rejects.toThrow(code("INVALID_INPUT"));
    }
  });

  it("throws for a public key of the wrong size", async () => {
    await expect(load().verify(new Uint8Array(31), message, new Uint8Array(64))).rejects.toThrow(code("INVALID_INPUT"));
  });
});

describe("protection from a faulty adapter", () => {
  const key = new Uint8Array(32);
  const signature = new Uint8Array(64);

  it.each([1, "true", {}, undefined, null])("never accepts %j as a valid signature", async (result) => {
    await expect(load({ ...ed25519, verify: async () => result as never }).verify(key, message, signature)).rejects.toThrow(code("ALGORITHM_FAILURE"));
  });

  it.each([
    ["no signer", undefined],
    ["another algorithm", { algorithm: "other", publicKey: key, sign: async () => signature }],
    ["a short public key", { algorithm: "test-ed25519", publicKey: new Uint8Array(3), sign: async () => signature }],
    ["a public key that is not bytes", { algorithm: "test-ed25519", publicKey: "key", sign: async () => signature }],
  ])("rejects a signer with %s", async (_name, signer) => {
    await expect(load({ ...ed25519, generateKey: async () => signer as never }).generateKey()).rejects.toThrow(code("ALGORITHM_FAILURE"));
  });

  it("rejects a signature of the wrong size", async () => {
    const signer = await load({ ...ed25519, generateKey: async () => ({ algorithm: "test-ed25519", publicKey: key, sign: async () => new Uint8Array(1) }) }).generateKey();
    await expect(signer.sign(message)).rejects.toThrow(code("ALGORITHM_FAILURE"));
  });

  it("keeps a leaked private key unreachable", async () => {
    const leaky = { algorithm: "test-ed25519", publicKey: key, secretKey: "SECRET", sign: async () => signature };
    const signer = await load({ ...ed25519, generateKey: async () => leaky }).generateKey();
    expect(Object.keys(signer).sort()).toEqual(["algorithm", "publicKey", "sign"]);
    expect(JSON.stringify(signer)).not.toContain("SECRET");
    signer.publicKey.fill(9);
    expect(signer.publicKey).toEqual(key);
  });

  it("drops third-party errors, which could quote a key", async () => {
    const algorithm = load({ ...ed25519, importKey: async ({ bytes }) => { throw new Error(`bad key ${bytes.join()}`); } });
    const error = await algorithm.importKey({ format: "seed", bytes: new Uint8Array(32).fill(7) }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PostkeyError);
    expect((error as PostkeyError).message).toBe("test-ed25519: key import failed");
    expect((error as PostkeyError).cause).toBeUndefined();
  });

  it("wipes the temporary private key copy, even after a failure", async () => {
    const seen: Uint8Array[] = [];
    const algorithm = load({ ...ed25519, importKey: async ({ bytes }) => { seen.push(bytes); expect(bytes[0]).toBe(7); throw new Error("x"); } });
    await algorithm.importKey({ format: "seed", bytes: new Uint8Array(32).fill(7) }).catch(() => {});
    expect(seen).toEqual([new Uint8Array(32)]);
  });

  it("does not let an adapter change the caller's message", async () => {
    const own = message.slice();
    const algorithm = load({ ...ed25519, verify: async (_key, input) => { input.fill(0); return false; } });
    await algorithm.verify(key, own, signature);
    expect(own).toEqual(message);
  });
});
