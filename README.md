# VaultBrief — Zero-Leak Hybrid Document Review Studio

> **Live Demo:** https://vaultbrief-b2ea7.web.app
> Built for **Google #BuildHybridAI 2026 Hackathon** · Licensed under **Apache-2.0**
> Powered exclusively by **Firebase AI Logic (`firebase/ai`)** hybrid inference (**Chrome Gemini Nano 4** on-device + **`gemini-4-hydrogen`** in-cloud).

---

## Why VaultBrief?

People routinely paste employment offers, freelance contracts, NDAs, and medical/insurance denial letters into cloud AI assistants to catch unfair clauses—leaking names, salaries, home addresses, SSNs, policy numbers, and bank accounts to remote servers.

**VaultBrief** turns Firebase AI Logic's hybrid inference into a **verifiable zero-leak privacy boundary**:

```text
┌─────────────────────────────────────────────────────────────────────────┐
│  STAGE 1: LOCAL PRIVACY VAULT  (Chrome Gemini Nano 4 · ONLY_ON_DEVICE) │
│  • Accepts pasted text OR PNG/JPEG document screenshots (multimodal)   │
│  • Extracts PII as structured JSON + merges deterministic regex guard  │
│  • Produces [PERSON_1], [MONEY_1], [ID_NUMBER_1] Token Map + Summary   │
└──────────────────────────────────┬──────────────────────────────────────┘
                                   │
                                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  DETERMINISTIC TAINT GUARD (100% Client-Side Verification Gate)        │
│  • Verifies 0 raw PII originals remain in sanitizedText                │
│  • Aborts cloud transmission immediately if any leak is detected       │
└──────────────────────────────────┬──────────────────────────────────────┘
                                   │  (0 bytes raw PII leave browser)
                                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  STAGE 2: STRATEGIC RISK BRIEF (PREFER_IN_CLOUD · gemini-4-hydrogen)   │
│  • Receives ONLY tokenized text                                        │
│  • Outputs Risk Score (0-100), Verdict, Red-Flag Rewrites, Scripts     │
│  • Offline? Automatically falls back to Gemini Nano 4 on-device!       │
└──────────────────────────────────┬──────────────────────────────────────┘
                                   │
                                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  STAGE 3: LOCAL RE-HYDRATION, TELEMETRY LEDGER & ZERO-PII FIRESTORE    │
│  • Swaps tokens back to real values strictly in browser memory         │
│  • Live Telemetry Ledger proves SDK inferenceSource, latency & payload │
│  • Firestore archives ONLY sanitized text & briefs (never raw PII)     │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Exact `InferenceMode` Routing Matrix (`src/lib/ai.ts`)

All AI calls use **only** `firebase/ai` (`getAI`, `getGenerativeModel`, `GoogleAIBackend`, `InferenceMode`, `Schema`). Both `inCloudParams.generationConfig.responseSchema` and `onDeviceParams.promptOptions.responseConstraint` are configured for structured JSON across hybrid runtimes.

| User Action | Privacy Policy | `InferenceMode` (`src/lib/ai.ts`) | Runtime Path |
| :--- | :--- | :--- | :--- |
| **1a. Scan & Redact Text** | `STRICT_LOCAL` (Default) | `InferenceMode.ONLY_ON_DEVICE` | **Gemini Nano 4** on-device only (0 bytes leave browser; works offline; fails closed if unavailable) |
| **1b. Scan & Redact Text** | `COMPATIBILITY_HYBRID` (Opt-in) | `InferenceMode.PREFER_ON_DEVICE` | **Gemini Nano 4** if ready, else automatic fallback to **`gemini-4-hydrogen`** |
| **1c. Document Photo OCR (PNG/JPEG)** | `STRICT_LOCAL` / `COMPATIBILITY_HYBRID` | `ONLY_ON_DEVICE` / `PREFER_ON_DEVICE` | Single-turn multimodal `generateContent([prompt, { type: "inlineData", inlineData }])` |
| **2. Deep Risk & Negotiation Brief** | Online or Offline | `InferenceMode.PREFER_IN_CLOUD` | **`gemini-4-hydrogen`** on sanitized tokens online; graceful fallback to **Gemini Nano 4** offline |

---

## Quick Start (Local Development)

### 1. Prerequisites
- **Node.js 20+** (verified on Node v24)
- **Chrome Desktop v139+** for live on-device Gemini Nano 4 inference (non-Nano browsers work automatically via Compatibility Hybrid Mode)
- A free-tier Firebase project (**Spark plan**, no credit card required)

### 2. Enable Chrome Gemini Nano 4 Flags (Desktop v139+)
Open these flags in Chrome, enable them, and restart Chrome:
1. `chrome://flags/#optimization-guide-on-device-model` → **Enabled BypassPerfRequirement**
2. `chrome://flags/#prompt-api-for-gemini-nano` → **Enabled**
3. *(Optional for local image OCR)* `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` → **Enabled**

When you launch VaultBrief, click **Prepare Nano 4 (On-Device)** in the top bar if Chrome needs to download the model weights.

### 3. Configure Firebase & AI Logic
```bash
npm install
npx -y firebase-tools@latest login
npx -y firebase-tools@latest use <YOUR_PROJECT_ID>
npx -y firebase-tools@latest init ailogic
npx -y firebase-tools@latest deploy --only auth,firestore
```

Copy `.env.example` to `.env.local` and populate your Firebase Web App credentials:
```bash
cp .env.example .env.local
```

### 4. Register Local App Check Debug Token
VaultBrief initializes **Firebase App Check (`ReCaptchaV3Provider`)** before calling `getAI()` (see `src/lib/firebase.ts`).
1. Keep `VITE_APPCHECK_DEBUG_TOKEN=true` in `.env.local`.
2. Start the dev server:
   ```bash
   npm run dev
   ```
3. Open DevTools Console and copy the printed `AppCheck debug token` UUID.
4. Register that UUID in **Firebase Console → Security → App Check → Apps → VaultBrief Web → Manage debug tokens**.

---

## Production Deployment (Firebase Hosting + App Check)

1. Create a **reCAPTCHA v3** site key for your Firebase Hosting domain and set `VITE_RECAPTCHA_V3_SITE_KEY` in `.env.local` (or your CI build environment).
2. Register the reCAPTCHA v3 secret key in **Firebase Console → Security → App Check → Apps → VaultBrief Web**.
3. Build and deploy:
   ```bash
   npm run build
   npx -y firebase-tools@latest deploy --only hosting,firestore,auth
   ```

---

## Security & Zero-Leak Architecture

- **Single SDK:** Exclusively uses `firebase/ai` (`GoogleAIBackend`); no external LLM SDKs or raw API keys exposed.
- **Deterministic Redactor + Taint Guard (`src/lib/redactor.ts`):** Combines AI entity extraction with deterministic regex matching (emails, phones, salaries/currencies, SSNs/IBANs/policy IDs, ISO dates) and enforces a hard pre-flight `verifyZeroPiiLeak()` check before any network call.
- **Hardened Firestore Rules (`firestore.rules`):** Anonymous Auth owner-scoped rules (`users/{uid}/briefs/{briefId}`), immutable writes (`allow update: if false`), and strict `hasOnly`/`hasAll` key validation rejecting raw PII fields (`extractedText`, `rawText`, `entities`, `cloudPayloadSent`).
- **Verifiable Telemetry (`src/components/TelemetryDrawer.tsx`):** Normalizes `result.response.inferenceSource` via `.toUpperCase()` and lets anyone inspect the exact sanitized string transmitted to `gemini-4-hydrogen`.

---

## License

Apache License 2.0 — see [LICENSE](./LICENSE).
