import { bytesToHex, concatBytes, equalPublicBytes, hexToBytes, PostkeyError, randomBytes, utf8ToBytes } from "@postkey/utils";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => vi.unstubAllGlobals());

describe("bytes", () => {
  it("round-trips every byte value", () => {
    const all = Uint8Array.from({ length: 256 }, (_, i) => i);
    expect(hexToBytes(bytesToHex(all))).toEqual(all);
    expect(bytesToHex(new Uint8Array())).toBe("0x");
    expect(hexToBytes("0xFf")).toEqual(Uint8Array.of(255));
  });

  it.each(["", "ff", "0xf", "0xzz", "0x 1", "0xff\n"])("rejects malformed hex %j", (value) => {
    expect(() => hexToBytes(value)).toThrow(PostkeyError);
  });

  it("does not repeat a rejected value in the error, in case it was a secret", () => {
    expect(() => hexToBytes("my-secret")).toThrow(expect.not.objectContaining({ message: expect.stringContaining("my-secret") }));
  });

  it("encodes, joins and compares", () => {
    expect(utf8ToBytes("é")).toEqual(Uint8Array.of(0xc3, 0xa9));
    expect(concatBytes(Uint8Array.of(1), new Uint8Array(), Uint8Array.of(2, 3))).toEqual(Uint8Array.of(1, 2, 3));
    expect(equalPublicBytes(Uint8Array.of(1, 2), Uint8Array.of(1, 2))).toBe(true);
    expect(equalPublicBytes(Uint8Array.of(1, 2), Uint8Array.of(1, 3))).toBe(false);
    expect(equalPublicBytes(Uint8Array.of(1), Uint8Array.of(1, 0))).toBe(false);
  });
});

describe("randomBytes", () => {
  it("fills requests larger than one WebCrypto call", () => {
    const bytes = randomBytes(70_000);
    expect(bytes.length).toBe(70_000);
    expect(bytes.subarray(65_536).some((byte) => byte !== 0)).toBe(true);
  });

  it.each([0, -1, 1.5, Number.NaN])("rejects length %s", (length) => {
    expect(() => randomBytes(length)).toThrow(PostkeyError);
  });

  it("fails closed when there is no secure generator", () => {
    vi.stubGlobal("crypto", undefined);
    expect(() => randomBytes(32)).toThrow(expect.objectContaining({ code: "UNSUPPORTED_ENVIRONMENT" }));
  });
});
