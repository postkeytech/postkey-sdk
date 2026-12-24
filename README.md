# Postkey SDK

A post-quantum security layer that wallets, dApps and blockchains can add to what they already have. Postkey is not a blockchain and not a wallet.

> **Status: early development.** Only the project structure and `@postkey/utils` exist so far. Nothing is published to npm, there has been no security audit, and it must not protect real funds.

## What it can and cannot do

Postkey signs and verifies with post-quantum algorithms such as ML-DSA (NIST FIPS 204). The blockchains it targets still check their own signatures, such as ECDSA or Ed25519. Until a chain or smart account verifies post-quantum signatures, a Postkey signature is extra proof alongside the normal one. It does not make an existing wallet quantum-proof.

## Packages

| Package | Responsibility | Phase | Status |
| --- | --- | --- | --- |
| `@postkey/utils` | Encoding, secure randomness, errors | 1 | Done |
| `@postkey/core` | Contracts and the algorithm registry | 2 | Planned |
| `@postkey/crypto` | Adapters around existing implementations | 3 | Planned |
| `@postkey/wallet` | Keys, signing, rotation, migration, connections | 4 | Planned |
| `@postkey/providers` | Chains and read access | 5 | Planned |
| `@postkey/sdk` | The public `Postkey` API | 4–5 | Planned |

Examples (phase 6) go in `examples/`. See [docs/structure.md](docs/structure.md) for the rules behind this layout.

## Development

Requires Node.js 22 or later.

```bash
npm install
npm run check
```

`check` builds every package, type-checks the tests and runs them.
