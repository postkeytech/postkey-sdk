# @postkey/core

The contracts every Postkey package shares, and the registry behind `registerAlgorithm()`. It contains no cryptography.

```ts
import { createAlgorithmRegistry } from "@postkey/core";

const registry = createAlgorithmRegistry();
registry.registerAlgorithm(myAlgorithm);

const algorithm = registry.getAlgorithm("ml-dsa-65");
const signer = await algorithm.generateKey();
const signature = await signer.sign(message);
const valid = await algorithm.verify(signer.publicKey, message, signature);
```

`myAlgorithm` implements `SignatureAlgorithm`. Ready-made adapters arrive with `@postkey/crypto` in phase 3. See [the architecture](../../docs/architecture.md) for the rules an adapter follows.
