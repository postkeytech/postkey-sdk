# Project structure

```
packages/
  utils/      encoding, secure randomness, errors   depends on nothing
  core/       contracts, algorithm registry         → utils
  crypto/     algorithm adapters                    → core, utils
  providers/  chains, read access                   → core, utils
  wallet/     keys, signing, connections            → core, utils
  sdk/        public API                            → core, crypto, providers, wallet
examples/     runnable examples
docs/         documentation
```

## Rules

1. **Dependencies point one way.** `wallet` and `providers` depend on contracts in `core`, never on `crypto`. Only `sdk` joins them. This is what lets an algorithm be swapped without touching wallet code.
2. **Cryptography lives in `crypto` only.** It is the smallest surface an auditor has to read.
3. **Undeclared imports fail the build.** Rollup treats an import missing from `package.json` as an error.
4. **Dependencies are not bundled.** Apps can see, deduplicate and update the cryptography they ship.
5. **Files stay separate in `dist/`, with `sideEffects: false`,** so unused algorithms and chains can be tree-shaken.

## Build

TypeScript compiles each package into `.build/` and writes type declarations to `dist/`. Rollup then writes the JavaScript to `dist/`. A package joins the build once it has `src/index.ts`, a `tsconfig.json` and a reference in the root `tsconfig.json`.
