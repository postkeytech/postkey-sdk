# Architecture

Postkey separates what an algorithm does from how it is implemented. Wallet and chain code depend on the contracts in `@postkey/core`. Cryptography sits behind them, in adapters.

```
your app → @postkey/sdk → wallet, providers → contracts in core ← adapters in crypto → existing implementations
```

## The contracts

| Contract | Role |
| --- | --- |
| `AlgorithmInfo` | Facts about an algorithm: standard, security category, sizes, status |
| `SignatureAlgorithm` | What an adapter implements: `generateKey`, `importKey`, `verify` |
| `Signer` | A private key that can be used but not read |
| `AlgorithmRegistry` | Registers, finds and lists algorithms |

## Decisions

**Private keys are signers, not bytes.** A `Signer` exposes a public key and `sign()`. The same shape fits a key in memory, a non-extractable WebCrypto key and a hardware device, so hardware support needs no new API.

**The registry checks every adapter.** `registerAlgorithm()` wraps an adapter and validates each input and output. A result other than `true` or `false` from `verify` is an error, so a faulty plugin cannot turn a truthy value into a valid signature.

**An id is registered once.** Nothing can silently replace an algorithm already in use. To swap an implementation, create a new registry and register the new adapter under the same id. Registries are independent, with no global state.

**There is no default algorithm in the registry.** An unknown id throws. Falling back to something else could weaken security without anyone noticing.

**Experimental algorithms need consent.** They register only with `{ allowExperimental: true }`. Falcon will use this until its NIST standard is final.

**Context is refused, never ignored.** FIPS 204 and FIPS 205 can bind a signature to one purpose. If an algorithm lacks this, passing a context throws.

**A hybrid is an ordinary algorithm.** ECDSA with ML-DSA will be one adapter with `kind: "hybrid"`, valid only when both signatures are. Wallet code needs no special case.

**Third-party errors are dropped.** They can quote their input, so callers get `ALGORITHM_FAILURE` with the algorithm and operation only.

## Writing an adapter

1. Wrap an existing implementation. Never write the algorithm yourself.
2. Derive the public key from the private key on import. Do not trust one supplied by the caller.
3. Resolve `verify` to `false` for any invalid signature.
4. Copy imported key bytes if you need them after `importKey` settles. The copy you receive is wiped.
5. Throw `PostkeyError` only with messages that are safe to show. Its message reaches the caller unchanged.

## Limits

The registry catches mistakes, not malice. An adapter runs inside your application and handles private keys, so register only code you trust.

Wiping memory is best effort, because JavaScript engines may keep copies.
