# Security

This project is in early development and has not been audited. Do not use it to protect real funds.

## Rules for contributors

- Never implement a cryptographic algorithm here. Adapters in `packages/crypto` wrap existing implementations, and no other package may import one.
- Never log, serialise or put key material in an error message.
- Never store a private key in `localStorage`, `sessionStorage` or a cookie.
- Fail closed: if a secure source or algorithm is missing, throw. Never fall back to something weaker.

## Known limits of the planned implementations

- **Platform cryptography** (Node.js with OpenSSL 3.5 or later, and browsers that support it) is preferred. ML-DSA support in browsers is still limited.
- **`@noble/post-quantum`**, the planned fallback, states that it has not been independently audited and does not claim constant-time execution. Its Falcon is the Round 3 version, not the unfinished FN-DSA standard, and its authors describe Falcon signing as weaker against side channels.
- JavaScript cannot guarantee that a secret is wiped from memory.

## Reporting a vulnerability

Use **Report a vulnerability** in this repository's Security tab. Please do not open a public issue.
