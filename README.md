# Device Bound Session Credentials (DBSC) Demo

This project demonstrates an implementation of the **Device Bound Session Credentials (DBSC)** protocol using **TypeScript + Cloudflare Workers**.

## Quick Start

### Local Development
```bash
npm install
npm run dev
```

### Deployment
```bash
npm run deploy
```

---

## What is DBSC?

**DBSC (Device Bound Session Credentials)** is a technology that transforms a session from "simple cookie presentation" into a process requiring **proof of possession** of a cryptographic secret that cannot be stolen.

### How it Works (Sequence Diagram)

```mermaid
sequenceDiagram
    participant Browser
    participant TPM/SecureEnclave
    participant Server

    Note over Browser,Server: 1. Registration (Login & Binding)
    Browser->>Server: Login (User/Pass)
    Server-->>Browser: 200 OK + auth_cookie (Long-lived) + Secure-Session-Registration header
    Browser->>TPM/SecureEnclave: Generate P-256 Key Pair
    TPM/SecureEnclave-->>Browser: Public Key
    Browser->>Server: POST /StartSession (Secure-Session-Response: dbsc+jwt with JWK)
    Server-->>Browser: 200 OK + sl_auth_cookie (Short-lived, 30s) + dbsc_state (Signed PK)

    Note over Browser,Server: 2. Refresh (Challenge-Response)
    Browser->>Server: POST /RefreshSession (no proof)
    Server-->>Browser: 403 + Secure-Session-Challenge header
    Browser->>TPM/SecureEnclave: Sign Challenge
    TPM/SecureEnclave-->>Browser: Signature
    Browser->>Server: POST /RefreshSession + Secure-Session-Response (dbsc+jwt proof)
    Server-->>Browser: 200 OK + New sl_auth_cookie
```

### Core Principles

1.  **Secret key never leaves the "vault"**: The private key is generated and stored in a hardware chip (TPM, Secure Enclave). It cannot be copied even if the device is infected with malware.
2.  **Short-lived cookies**: DBSC uses cookies with a very short lifespan (e.g., 30 seconds or 5 minutes). If an attacker steals such a cookie, it will expire before they can reasonably use it.
3.  **Magic of Renewal (Challenge-Response)**: To obtain a new cookie, the browser must sign a random "challenge" from the server using its private key. A hacker cannot replicate this without access to the hardware key.
4.  **Origin Binding**: The website's domain is always "baked into" the signature. This protects against Relay attacks (where a hacker tries to use your key to log in to another site).

### Security Impact
Session theft is transformed from "permanent access" into a "very short race against time" that the hacker is almost guaranteed to lose. For the legitimate user, the renewal process happens **completely invisibly** in the background.

---

## Security

- **Secret from environment**: HMAC signing key is loaded from `SECRET_KEY` env variable (Cloudflare Secret). Hardcoded fallback is used only in local dev.
- **Algorithm whitelist**: Only `ES256` and `RS256` are accepted in DBSC JWTs. Prevents algorithm substitution attacks (`alg: none`, `HS256` confusion).
- **Dynamic Secure flag**: Cookies are set with `Secure` flag automatically when served over HTTPS.
- **One-time challenges**: Registration and refresh challenges are deleted after use to prevent replay attacks.
- **HttpOnly cookies**: All session cookies are `HttpOnly` — not accessible to JavaScript.
- **SameSite=Lax**: Prevents CSRF on POST endpoints.

### Production Checklist

- [ ] Set `SECRET_KEY` via `wrangler secret put SECRET_KEY`
- [ ] Deploy behind HTTPS (Cloudflare provides this automatically)
- [ ] Remove `/GetRegistrationChallenge` endpoint (only needed for JS simulator)

---

## Demonstration

### Full Cycle: Login -> Register -> Refresh -> Logout
![DBSC Flow Video](./flow_demo.webp)