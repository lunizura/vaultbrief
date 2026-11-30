# PROJECT_SPEC.md — VaultBrief (Zero-Leak Hybrid Document Review Studio)

> **Target Event:** Google #BuildHybridAI 2026 Hackathon (Web / Chrome Desktop v139+)
> **License:** Apache-2.0
> **Mission for AI Coding Agent:** Read this entire specification before writing code. Build a production-grade, visually polished React + TypeScript + Vite web application powered exclusively by **Firebase AI Logic (`firebase/ai`)** hybrid inference.

---

## 1. Product Concept & Why It Wins

### The Problem
Freelancers, job seekers, HR teams, and small business owners constantly paste sensitive documents—employment offers, freelance contracts, NDAs, and medical/insurance letters—into cloud AI tools to spot risky clauses. Doing so leaks personally identifiable information (PII) like full names, salaries, home addresses, phone numbers, tax/national IDs, and bank accounts to remote servers.

### The Solution: **VaultBrief**
**VaultBrief** turns Firebase AI Logic's hybrid inference into a **verifiable privacy boundary**:

1. **Stage 1 — Local Privacy Vault (`ONLY_ON_DEVICE` via Gemini Nano 4, or `PREFER_ON_DEVICE` in Compatibility Mode):**
   * Runs **100% locally in Chrome** (even with Wi-Fi turned off!).
   * Accepts **pasted text OR a document photo/screenshot (PNG/JPEG)** via Gemini Nano 4 multimodal input.
   * Extracts sensitive PII entities as **structured JSON**, generates a local **Token Map** (`[PERSON_1]`, `[ORG_1]`, `[MONEY_1]`, `[ID_1]`, `[CONTACT_1]`, `[ADDRESS_1]`), and produces a **Sanitized Document** plus an instant **Offline Quick Summary**.
   * A deterministic client-side **Taint Guard** double-checks the sanitized payload before any network call is allowed—guaranteeing **0 bytes of raw PII leave the browser**.

2. **Stage 2 — Cloud Strategic Analysis (`ONLY_IN_CLOUD` / `PREFER_IN_CLOUD` via `gemini-4-hydrogen`):**
   * Receives **only the sanitized, token-redacted text** (never raw PII, never raw document images).
   * Performs deep legal/strategic reasoning and returns structured JSON: **Overall Risk Score (0–100)**, **Verdict Tier**, **Red-Flag Clauses** (with severity, explanation, and suggested replacement language), **Key Obligations**, and **Negotiation Talking Points**.
   * If the user is offline, `PREFER_IN_CLOUD` gracefully falls back to on-device Gemini Nano 4 for an **Offline Essential Risk Scan** so the app never breaks without internet.

3. **Stage 3 — Local Re-hydration & Export (100% Client-Side):**
   * Locally swaps `[PERSON_1]`, `[MONEY_1]`, etc. back into the final report inside the browser (with a one-click toggle to view either **Sanitized** or **Re-hydrated** output).
   * Saves **only sanitized session metadata & briefs** to Cloud Firestore (via Firebase Anonymous Auth) so sensitive raw text is never persisted in the cloud.
   * Includes a live **Hybrid Telemetry Ledger** proving exact `inferenceSource` (`ON_DEVICE` vs `IN_CLOUD`), latency (ms), payload preview, and Taint Guard verification for every single AI call.

---

## 2. Hard Technical Rules (DO NOT VIOLATE)

Before writing Firebase code, invoke and follow the installed **Firebase Agent Skills** (`firebase-ai-logic-basics`).

1. **Single AI SDK Mandate:** ALL generative AI calls MUST use `firebase/ai` from Firebase JS SDK `^13.0.0` (or `^12.5.0+`). **NEVER** install or import `@google/genai`, `@google/generative-ai`, OpenAI, or direct REST APIs.
2. **Backend:** Use `GoogleAIBackend` (Gemini Developer API, free tier, no billing required):
   ```ts
   const ai = getAI(firebaseApp, { backend: new GoogleAIBackend() });
   ```
3. **Cloud Model Name:** Explicitly configure `inCloudParams.model = "gemini-4-hydrogen"` (free tier, billing not required). Keep `"gemini-3.5-flash-lite"` as an optional fallback constant. **NEVER** use deprecated models (`gemini-1.5-*`, `gemini-2.0-*`).
4. **Gemini 4.x Parameter Safety:** **DO NOT** pass `thinkingBudget`, `thinkingConfig: { thinkingLevel: "MINIMAL" }`, `thinkingConfig: { thinkingLevel: "XHIGH" }`, `topK`, or unnecessary `temperature` overrides to `gemini-4-hydrogen` (causes HTTP 400 errors).
5. **Single-Turn Only for On-Device:** Chrome Gemini Nano 4 supports single-turn `generateContent()` and `generateContentStream()` (text, text+image JPEG/PNG, and structured JSON). **DO NOT** use `startChat()`.
6. **Hybrid Structured Output Syntax:** When a model may run either on-device or in-cloud, configure **BOTH**:
   * Cloud: `inCloudParams: { model: "gemini-4-hydrogen", generationConfig: { responseMimeType: "application/json", responseSchema: schema } }`
   * On-device: `onDeviceParams: { promptOptions: { responseConstraint: schema } }`
   * Always wrap `JSON.parse()` in a safe markdown-fence stripper + try/catch fallback in case a model wraps JSON in backticks.
7. **Normalize `inferenceSource`:** In Firebase JS SDK v13+, `result.response.inferenceSource` can be lowercase (`"on_device"` / `"in_cloud"`) or uppercase (`"ON_DEVICE"` / `"IN_CLOUD"`). Always normalize via `.toUpperCase()`.
8. **Safe Chrome API Guards:** Guard all `LanguageModel` availability checks with `typeof LanguageModel !== "undefined"` so the app loads cleanly in Firefox, Safari, or older Chrome without crashing.
9. **App Check & Security:** Initialize Firebase App Check (`ReCaptchaV3Provider`) before calling `getAI()`. Support `VITE_APPCHECK_DEBUG_TOKEN` in `import.meta.env.DEV`, and `VITE_RECAPTCHA_V3_SITE_KEY` in production. Never commit secrets or `.env.local`.

---

## 3. Tech Stack & Exact Project Structure

* **Framework:** Vite + React + TypeScript
* **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`) + `lucide-react` icons
* **Firebase:** `firebase` (AI Logic, App Check, Auth, Firestore, Hosting)
* **Zero unnecessary dependencies:** Do not add heavy UI component libraries (no MUI/Chakra); craft clean Tailwind components.

```text
vaultbrief/
├── LICENSE                       # Apache-2.0 (created on GitHub)
├── README.md                     # Judge-ready documentation + architecture
├── PROJECT_SPEC.md               # This file
├── .env.example                  # Placeholder env vars (committed)
├── .env.local                    # Real keys + debug token (gitignored)
├── firebase.json                 # Hosting + Firestore config
├── firestore.rules               # Auth-scoped rules (users/{uid}/briefs)
├── package.json
├── index.html
└── src/
    ├── main.tsx
    ├── index.css                 # Tailwind v4 + custom subtle animations
    ├── App.tsx                   # Top-level layout & state orchestration
    ├── types/
    │   └── vault.ts              # All TypeScript interfaces & enums
    ├── data/
    │   └── samples.ts            # 3 realistic 1-click sample documents
    ├── lib/
    │   ├── firebase.ts           # Firebase App, App Check, Auth, Firestore init
    │   ├── ai.ts                 # Core Firebase AI Logic hybrid models & schemas
    │   ├── redactor.ts           # Deterministic regex backup + Token Map + Taint Guard + Re-hydrator
    │   ├── nanoStatus.ts         # Safe LanguageModel availability & download monitor
    │   └── history.ts            # Firestore CRUD for sanitized brief history
    └── components/
        ├── Navbar.tsx            # Brand, Chrome Nano 4 Readiness Pill, Offline/Online indicator, Privacy Lock toggle
        ├── NanoBanner.tsx        # Guided Nano download progress OR Compatibility Mode switch for non-Nano browsers
        ├── PipelineStepper.tsx   # Visual 3-stage flow: [1. Local Vault] -> [2. Cloud Strategy] -> [3. Re-hydrated Brief]
        ├── InputWorkspace.tsx    # Textarea, PNG/JPEG image dropzone, 3 Sample Buttons, Action buttons
        ├── VaultRedactionView.tsx# Side-by-side / tabbed Raw vs Sanitized diff, PII Entity Chips, Taint Guard certificate, Offline Quick Summary
        ├── CloudBriefView.tsx    # Risk Score Gauge (0-100), Red-Flag Cards, Obligations, Negotiation Scripts, Re-hydrate toggle, Export Markdown
        ├── TelemetryDrawer.tsx   # Live Hybrid AI Ledger: mode, inferenceSource badge, latency, payload inspector (0 PII bytes verified)
        └── HistorySidebar.tsx    # Collapsible Firestore history of past sanitized reviews
```

---

## 4. Exact Data Schemas & TypeScript Contracts (`src/types/vault.ts`)

```ts
export type NormalizedSource = "ON_DEVICE" | "IN_CLOUD" | "UNKNOWN";

export type PrivacyPolicy = "STRICT_LOCAL" | "COMPATIBILITY_HYBRID";

export type PiiCategory =
  | "PERSON"
  | "ORG"
  | "MONEY"
  | "ID_NUMBER"
  | "CONTACT"
  | "ADDRESS"
  | "DATE";

export interface PiiEntity {
  original: string;
  category: PiiCategory;
  token: string; // e.g. "[PERSON_1]"
  detectedBy: "GEMINI_NANO" | "REGEX_GUARD" | "BOTH";
}

export interface VaultScanResult {
  extractedText: string;          // Raw text (or OCR text extracted locally from image)
  sanitizedText: string;          // Text with all PII replaced by tokens
  entities: PiiEntity[];
  offlineQuickSummary: string;    // 2-3 sentence summary generated on-device
  documentType: string;           // e.g. "Freelance Contract", "Job Offer", "Medical Notice"
  taintCheckPassed: boolean;      // True only if 0 raw PII originals remain in sanitizedText
  inferenceSource: NormalizedSource;
  latencyMs: number;
}

export interface RedFlagClause {
  title: string;
  severity: "HIGH" | "MEDIUM" | "LOW";
  excerpt: string;                // Quote using sanitized tokens
  riskExplanation: string;
  suggestedRewrite: string;
}

export interface StrategyBriefResult {
  riskScore: number;              // 0 (safe) to 100 (critical risk)
  verdict: "SAFE_TO_SIGN" | "REVIEW_CAREFULLY" | "HIGH_RISK_NEGOTIATE";
  executiveSummary: string;
  redFlags: RedFlagClause[];
  keyObligations: string[];
  negotiationPoints: string[];
  inferenceSource: NormalizedSource;
  latencyMs: number;
  cloudPayloadSent: string;       // Exact sanitized string transmitted (for Telemetry Proof)
}

export interface TelemetryEvent {
  id: string;
  timestamp: string;
  stage: "VAULT_REDACT" | "OFFLINE_OCR" | "CLOUD_STRATEGY";
  requestedMode: string;          // e.g. "ONLY_ON_DEVICE" | "PREFER_ON_DEVICE" | "PREFER_IN_CLOUD"
  actualSource: NormalizedSource; // Normalized SDK inferenceSource
  modelLabel: string;             // "Gemini Nano 4 (On-Device)" | "gemini-4-hydrogen (Cloud)"
  latencyMs: number;
  piiBlockedCount: number;
  taintCheckPassed: boolean;
  payloadSnippet: string;         // First 240 chars sent to model
}

export interface SavedBriefRecord {
  id: string;
  createdAt: number;
  documentType: string;
  riskScore: number;
  verdict: StrategyBriefResult["verdict"];
  sanitizedText: string;          // NEVER save raw PII to Firestore!
  brief: Omit<StrategyBriefResult, "cloudPayloadSent">;
  piiRedactedCount: number;
}
```

---

## 5. Core Firebase AI Logic Implementation (`src/lib/ai.ts`)

Follow this exact architecture so structured JSON works seamlessly on BOTH Gemini Nano 4 and `gemini-4-hydrogen`:

### A. Structured Schemas (using `Schema` from `"firebase/ai"`)

1. **`vaultScanSchema`** (for Stage 1 — PII extraction & quick offline summary):
   * `documentType`: `Schema.string()`
   * `offlineQuickSummary`: `Schema.string()`
   * `entities`: `Schema.array({ items: Schema.object({ properties: { original: Schema.string(), category: Schema.enumString({ enum: ["PERSON", "ORG", "MONEY", "ID_NUMBER", "CONTACT", "ADDRESS", "DATE"] }) } }) })`
   * *(Keep schemas compact! Overly nested schemas can trigger state limits in constrained decoding.)*

2. **`strategyBriefSchema`** (for Stage 2 — Cloud Strategic Analysis):
   * `riskScore`: `Schema.integer()`
   * `verdict`: `Schema.enumString({ enum: ["SAFE_TO_SIGN", "REVIEW_CAREFULLY", "HIGH_RISK_NEGOTIATE"] })`
   * `executiveSummary`: `Schema.string()`
   * `redFlags`: `Schema.array({ items: Schema.object({ properties: { title: Schema.string(), severity: Schema.enumString({ enum: ["HIGH", "MEDIUM", "LOW"] }), excerpt: Schema.string(), riskExplanation: Schema.string(), suggestedRewrite: Schema.string() } }) })`
   * `keyObligations`: `Schema.array({ items: Schema.string() })`
   * `negotiationPoints`: `Schema.array({ items: Schema.string() })`

### B. Routing Matrix (Expose Clearly in UI & README)

| User Action | Privacy Policy | `InferenceMode` Passed to `getGenerativeModel` | Expected Runtime Path |
| :--- | :--- | :--- | :--- |
| **1a. Scan & Redact Text** | `STRICT_LOCAL` (Default) | `InferenceMode.ONLY_ON_DEVICE` | **Gemini Nano 4** (0 bytes leave device; works offline; fails closed if Nano unavailable) |
| **1b. Scan & Redact Text** | `COMPATIBILITY_HYBRID` (Opt-in for non-Nano browsers) | `InferenceMode.PREFER_ON_DEVICE` | **Gemini Nano 4** if available, else automatic fallback to `gemini-4-hydrogen` |
| **1c. Extract Text from Document Photo (PNG/JPEG)** | `STRICT_LOCAL` / `COMPATIBILITY_HYBRID` | `ONLY_ON_DEVICE` / `PREFER_ON_DEVICE` | Multimodal single-turn `generateContent([prompt, { inlineData: { data, mimeType } }])` |
| **2. Deep Risk & Negotiation Analysis** | Online or Offline | `InferenceMode.PREFER_IN_CLOUD` | **`gemini-4-hydrogen`** on sanitized text when online; automatically falls back to **Gemini Nano 4** if offline! |

### C. Deterministic Redactor + Taint Guard (`src/lib/redactor.ts`)
To guarantee 100% reliability in demos and real-world use:
1. Take AI-detected `entities` from Stage 1 AND merge them with deterministic regex matches for:
   * Emails (`/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi` -> `CONTACT`)
   * Phone numbers (`/(?:\+?\d{1,3}[\s.-]?)?\(?\d{2,4}\)?[\s.-]?\d{3,4}[\s.-]?\d{3,5}/g` -> `CONTACT`)
   * Currency/Salary amounts (`/(?:USD|\$|EUR|€|IDR|Rp\.?)\s?\d[\d.,]*(?:\s?(?:k|K|M|million|juta))?/g` -> `MONEY`)
   * SSN / Tax / Bank / Account IDs (`/\b(?:\d{3}-\d{2}-\d{4}|[A-Z]{2}\d{2}[A-Z0-9]{10,24}|\d{12,16})\b/g` -> `ID_NUMBER`)
2. Deduplicate and sort longest-first before replacing occurrences in `rawText` with stable tokens (`[PERSON_1]`, `[MONEY_1]`, etc.).
3. **Taint Guard Function (`verifyZeroPiiLeak(sanitizedText, entities)`):**
   * Checks that **zero** `entity.original` strings (length >= 3) appear anywhere inside `sanitizedText` (case-insensitive).
   * If any leak is detected, **abort the cloud request** and highlight the leaked token in red.
4. **Local Re-hydrator (`rehydrateText(text, entities)`):**
   * Replaces every `[CATEGORY_N]` token in the cloud brief back with `entity.original` strictly in browser memory.

---

## 6. Three Pre-Loaded Realistic Sample Documents (`src/data/samples.ts`)

Include 3 one-click sample pills right above the editor so judges can test immediately:

1. **Freelance Web Dev Contract (Trap Clauses):**
   * Contains fictional names (`Maya Santoso`, `Apex Digital Holdings LLC`), email (`maya.santoso@protonmail.example`), phone (`+62 812-3456-7890`), bank account (`ID89 0014 8821 9043 1120`), fee (`$14,500`), plus **3 obvious legal traps**: (a) 90-day Net payment with no late fee, (b) blanket IP assignment including pre-existing personal open-source tools, (c) unlimited personal liability indemnification.
2. **Senior Engineer Job Offer (Non-Compete & Cliff):**
   * Contains fictional candidate (`Daniel Park`), address (`742 Evergreen Terrace, Austin, TX 78701`), SSN (`123-45-6789`), base salary (`$165,000`), sign-on bonus (`$15,000` with 24-month full clawback), and a broad 18-month industry-wide non-compete clause.
3. **Insurance Claim Denial Letter (Medical Privacy):**
   * Contains fictional patient (`Rina Kusuma`), DOB (`1994-08-17`), policy ID (`POL-994827110`), hospital (`Harborview Medical Center`), claim amount (`$4,820`), and a short 14-day appeal deadline hidden in fine print.

---

## 7. Visual Design & Judge-Winning UX Guidelines

Judging puts **25% weight on Design ("feels like a complete, coherent product, not a rough POC")**. Follow this exact aesthetic:

* **Theme:** Crisp, high-trust **Dark Security Studio** palette:
  * Background: `bg-slate-950` (`#020617`) with subtle `bg-slate-900/80` elevated cards and `border-slate-800`.
  * **On-Device / Privacy Accent:** Emerald (`emerald-400` / `emerald-500/15` pills) — whenever something runs locally on Gemini Nano 4, it glows emerald with a Shield/Cpu icon.
  * **Cloud / Strategy Accent:** Indigo (`indigo-400` / `indigo-500/15` pills) — whenever sanitized reasoning runs on `gemini-4-hydrogen`, it glows indigo with a Cloud/Sparkles icon.
  * **Risk Severity Colors:** Rose (`rose-400`) for High Risk, Amber (`amber-400`) for Medium Risk, Sky/Emerald for Safe.
* **Key UI Moments Judges Must See Within 3 Seconds:**
  1. **Top Navbar Status Cluster:**
     * Brand: **VaultBrief** with shield icon + subtitle *"Hybrid AI Privacy Studio"*.
     * Live **Chrome Nano 4 Pill**:
       * `available` → Green dot: `Gemini Nano 4 Ready`
       * `downloadable` → Clickable amber button: `Prepare Nano 4 (On-Device)` (runs `LanguageModel.create()` with live `%` progress bar!)
       * `downloading` → Animated progress pill: `Downloading Nano 4 (42%)`
       * `unavailable` → Slate pill: `Cloud Hybrid Fallback`
     * Live **Network Pill**: Automatically updates via `window.addEventListener("online"/"offline")` (`Online` vs `Offline — Local Mode Active`).
     * **Privacy Lock Switch**: `Strict Local Vault (ONLY_ON_DEVICE)` vs `Compatibility Hybrid (PREFER_ON_DEVICE)`.
  2. **Animated 3-Stage Pipeline Bar:**
     * `[1. Local Vault Scan (Nano 4)]` ──▶ `[Taint Guard: 0 PII Leaked]` ──▶ `[2. Cloud Strategy (gemini-4-hydrogen)]` ──▶ `[3. Local Re-hydration]`
  3. **Side-by-Side Diff & Redaction Highlighting:**
     * In Stage 1 output, highlight redacted tokens (`[PERSON_1]`, `[MONEY_1]`) as color-coded inline badges so the transformation is visually unmistakable.
  4. **Explicit "Inspect Exact Cloud Payload" Modal/Drawer:**
     * In the **Hybrid Telemetry Drawer** at the bottom/side, let judges click any log entry to inspect the exact sanitized text sent to `gemini-4-hydrogen` alongside the SDK's raw `inferenceSource` badge and millisecond latency.
  5. **One-Click "Re-hydrate Personal Details" Toggle** on the final Strategy Brief, plus **Copy Markdown** and **Download `.md` Report** buttons.

---

## 8. Step-by-Step Build Sequence for the AI Agent

Execute in this exact order. **Run `npm run build` after Milestones 2, 4, and 6** to guarantee zero TypeScript or Vite bundling errors.

### Milestone 1: Core Infrastructure & Types
* Create `src/types/vault.ts`, `src/data/samples.ts`, `src/lib/firebase.ts`, `src/lib/nanoStatus.ts`, and `.env.example`.
* Configure `firebase.json` (Hosting `dist` SPA rewrite + Firestore rules) and `firestore.rules`.

### Milestone 2: Hybrid AI Engine + Redactor + Taint Guard
* Implement `src/lib/ai.ts` using `firebase/ai` (`getAI`, `getGenerativeModel`, `GoogleAIBackend`, `InferenceMode`, `Schema`).
* Implement `src/lib/redactor.ts` (regex backup, token mapping, `verifyZeroPiiLeak`, `rehydrateText`).
* Implement `src/lib/history.ts` (Anonymous sign-in + Firestore save/load/delete under `users/{uid}/briefs`, strictly excluding raw PII).
* **Gate:** Run `npm run build` and verify zero errors.

### Milestone 3: Navigation, Status Banner & Input Workspace
* Build `Navbar.tsx`, `NanoBanner.tsx`, `PipelineStepper.tsx`, and `InputWorkspace.tsx` (including text input, PNG/JPEG image upload converting to base64 `inlineData`, and the 3 sample document buttons).

### Milestone 4: Stage 1 Vault Redaction View & Stage 2 Cloud Brief View
* Build `VaultRedactionView.tsx` (inline highlighted tokens, PII inventory table, Taint Guard pass badge, Offline Quick Summary card, and the primary **"Send Sanitized Text to Cloud Analysis"** button).
* Build `CloudBriefView.tsx` (SVG circular Risk Score gauge, Verdict badge, expandable Red-Flag cards with suggested rewrites, Key Obligations, Negotiation Talking Points, Re-hydrate toggle, and Copy/Download Markdown export).
* **Gate:** Run `npm run build` and verify zero errors.

### Milestone 5: Hybrid Telemetry Drawer & Firestore History Sidebar
* Build `TelemetryDrawer.tsx` showing every SDK call with normalized `ON_DEVICE` / `IN_CLOUD` badges, requested `InferenceMode`, latency in ms, PII count blocked, and expandable sanitized payload preview.
* Build `HistorySidebar.tsx` allowing users to reload past sanitized reviews stored in Firestore.

### Milestone 6: Final Integration, Polish & Judge-Ready README
* Wire everything together cleanly in `App.tsx` with crisp loading states, clear error messages (e.g., if `ONLY_ON_DEVICE` fails because Nano 4 isn't ready, offer a 1-click button to either download Nano 4 or switch to Compatibility Mode).
* Generate a comprehensive `README.md` documenting:
  * Value proposition & hybrid architecture diagram (text/table)
  * Exact `InferenceMode` routing table pointing directly to `src/lib/ai.ts`
  * Chrome v139+ flag & `npx -y firebase-tools@latest init ailogic` setup instructions
  * App Check & Firebase Hosting deployment steps
* **Final Gate:** Run `npm run build` and confirm clean production bundle in `dist/`.

---

## 9. Copy-Paste Kickoff Prompt for Your AI Coding Agent

Once you finish **Phase 1 & Phase 2** (creating the repo with Apache-2.0 license, running `npm install`, installing Firebase Agent Skills, running `init ailogic`, and setting `.env.local`), save this file as `PROJECT_SPEC.md` in your repo root and paste this exact prompt into your AI coding agent:

```text
Read PROJECT_SPEC.md completely and use the installed Firebase Agent Skills (firebase-ai-logic-basics).

Build VaultBrief cleanly from Milestone 1 through Milestone 6 in order.
Follow EVERY rule in Section 2 strictly:
- Use ONLY `firebase/ai` (`GoogleAIBackend`, `InferenceMode`, `Schema`). Never install or call external AI SDKs.
- Use `gemini-4-hydrogen` for `inCloudParams.model` and do NOT set `thinkingBudget`.
- Configure BOTH `inCloudParams.generationConfig.responseSchema` and `onDeviceParams.promptOptions.responseConstraint` for structured JSON output.
- Normalize `result.response.inferenceSource` with `.toUpperCase()`.
- Guard `LanguageModel` with `typeof LanguageModel !== "undefined"`.

After finishing Milestone 2, Milestone 4, and Milestone 6, run `npm run build` and fix any TypeScript or bundling issues before proceeding. Let's start with Milestone 1 and Milestone 2 now.
```