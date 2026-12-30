# Postkey SDK

Postkey is a universal post-quantum security layer. It integrates with existing wallets, applications and blockchain infrastructure, so developers can adopt post-quantum cryptography through one TypeScript SDK while keeping their current stack.

**Status: in active development.** The foundation and the algorithm registry are complete, and the post-quantum adapters are next. Every feature below is labelled **Available**, **Upcoming** or **Planned**.

[Website](https://www.postkey.tech) · [Architecture](docs/architecture.md) · [Project structure](docs/structure.md) · [Security policy](SECURITY.md)

## Why Postkey

**The threat.** Most blockchains authorize transactions with elliptic-curve signatures such as ECDSA and Ed25519. A sufficiently powerful quantum computer running Shor's algorithm could derive a private key from its public key. Many public keys are already permanently visible on-chain.

**The challenge.** NIST finalized its first post-quantum signature standards, ML-DSA and SLH-DSA, in 2024. Adopting them touches key management, signing flows, account models and chain verification. Replacing every wallet at once is unrealistic, so the transition will happen in stages.

**The approach.** Postkey is designed as the compatibility layer for that transition. Wallets, dApps, smart accounts, exchanges and AI agents integrate one SDK, add post-quantum signatures alongside their existing ones, and move to native verification as each chain introduces it.

## Features

| Feature | Description | Status |
| --- | --- | --- |
| Secure randomness | Platform-backed entropy that fails closed | Available |
| Encoding and typed errors | Strict byte handling, with key material kept out of error messages | Available |
| Algorithm registry | Add or swap algorithms with `registerAlgorithm()`, with every input and output checked | Available |
| Key generation | Post-quantum keypairs, with import and public key export | Upcoming |
| Message signing and verification | Post-quantum signatures through one interface | Upcoming |
| Transaction signing | Sign and verify transactions | Planned |
| Hybrid signatures | ECDSA and ML-DSA together | Planned |
| Key rotation and migration | A staged path from existing keys | Planned |
| Wallet scanning | Risk score, key exposure and upgrade guidance in code | Planned |

Want to check a wallet now? The [Postkey wallet scanner](https://www.postkey.tech) is live on the web.

## Architecture

Postkey is a set of focused packages. Dependencies flow in one direction, and all cryptography lives in a single package, which keeps algorithms swappable and the audit surface small.

| Package | Responsibility | Status |
| --- | --- | --- |
| `@postkey/utils` | Encoding, secure randomness and errors | Available |
| `@postkey/core` | Shared contracts and the algorithm registry | Available |
| `@postkey/crypto` | Adapters around established cryptographic implementations | Upcoming |
| `@postkey/wallet` | Keys, signing, rotation, migration and wallet connections | Planned |
| `@postkey/providers` | Chain definitions and network access | Planned |
| `@postkey/sdk` | The unified `Postkey` API | Planned |

Packages are ESM, strictly typed and built for tree-shaking. Dependencies stay external, so your team can review and update the cryptography it ships.

## Installation

Build from source with Node.js 22 or later:

```bash
git clone https://github.com/postkeytech/postkey-sdk.git
cd postkey-sdk
npm install
npm run build
```

The `@postkey/sdk` npm package is planned for the first release.

## Quick Start

**Available now.** Save this as `quickstart.mjs` in the repository root and run `node quickstart.mjs`:

```js
import { bytesToHex, hexToBytes, randomBytes } from "@postkey/utils";

const challenge = randomBytes(32);
const encoded = bytesToHex(challenge);

console.log(encoded);
console.log(hexToBytes(encoded).length); // 32
```

**API preview.** This is the interface planned for `@postkey/sdk`. Details may change before release:

```ts
import { Postkey } from "@postkey/sdk";

const wallet = await Postkey.create();

const signature = await wallet.sign(message);
const valid = await wallet.verify(message, signature);
```

## Supported Algorithms

| Algorithm | Standard | Type | Status |
| --- | --- | --- | --- |
| ML-DSA | NIST FIPS 204 | Lattice-based | Upcoming |
| SLH-DSA | NIST FIPS 205 | Hash-based | Upcoming |
| Falcon | FN-DSA, NIST standard in progress | Lattice-based | Upcoming, experimental |
| ECDSA + ML-DSA | Hybrid | Classical and post-quantum | Planned |

Postkey builds on established implementations through adapters, starting with the cryptography built into Node.js and modern browsers.

## Supported Wallets

Planned integrations: MetaMask, WalletConnect, Coinbase Wallet, Rabby, Backpack and Phantom.

## Supported Chains

| Family | Planned networks |
| --- | --- |
| EVM | Ethereum, Base, Arbitrum, Optimism, Polygon, BNB Chain, Avalanche |
| Solana | Solana |
| Move | Sui, Aptos |
| NEAR | NEAR |
| Bitcoin | Bitcoin |

Postkey signatures are designed to work alongside each network's own transaction signatures. Native enforcement arrives as chains and smart accounts add post-quantum verification.

## Roadmap

- [x] Workspace, build system and test setup
- [x] Encoding, secure randomness and typed errors
- [x] Algorithm registry and shared contracts
- [ ] ML-DSA, SLH-DSA and Falcon adapters (upcoming)
- [ ] Secure key generation and signature verification
- [ ] Hybrid signatures
- [ ] Wallet SDK with key rotation and migration tools
- [ ] Chain and provider SDK
- [ ] Examples and complete API documentation
- [ ] Independent security audit
- [ ] First production release on npm

On the longer-term roadmap: account abstraction support, ZK integrations and chain-native quantum support.

## Security

Security shapes the architecture from the first package:

- The registry checks every algorithm it loads, and never replaces one or falls back silently.
- Cryptography is isolated behind adapters and built on established implementations.
- Randomness comes from the platform's secure generator and fails closed.
- Error messages keep key material and rejected values private.

An independent security audit will be completed before the first production release. Until then, use Postkey for development and evaluation, and keep real funds on your existing setup. See the [security policy](SECURITY.md) for implementation notes and reporting.

## Vision

Postkey aims to become the universal post-quantum security layer for Web3, allowing every wallet, application and blockchain to transition to quantum-safe cryptography without sacrificing compatibility.
