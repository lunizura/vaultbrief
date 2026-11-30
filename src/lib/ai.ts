import { getGenerativeModel, InferenceMode, Schema } from "firebase/ai";
import { getFirebaseAI } from "./firebase";
import { buildRedactionVault, verifyZeroPiiLeak, type RawDetectedEntity } from "./redactor";
import type {
  NormalizedSource,
  PiiCategory,
  PrivacyPolicy,
  RedFlagClause,
  StrategyBriefResult,
  TelemetryEvent,
  VaultScanResult,
} from "../types/vault";

// Rule 3: Explicit cloud model configuration (free tier, no billing required)
export const CLOUD_MODEL = "gemini-4-hydrogen";
export const FALLBACK_CLOUD_MODEL = "gemini-3.5-flash-lite";

const PII_CATEGORIES: PiiCategory[] = [
  "PERSON",
  "ORG",
  "MONEY",
  "ID_NUMBER",
  "CONTACT",
  "ADDRESS",
  "DATE",
];

// ============================================================================
// Structured Output Schemas (Dual Cloud Schema + On-Device JSON Schema)
// Rule 6: Configure BOTH responseSchema (cloud) and responseConstraint (Nano)
// ============================================================================

const vaultScanCloudSchema = Schema.object({
  properties: {
    documentType: Schema.string(),
    offlineQuickSummary: Schema.string(),
    entities: Schema.array({
      items: Schema.object({
        properties: {
          original: Schema.string(),
          category: Schema.enumString({ enum: PII_CATEGORIES }),
        },
      }),
    }),
  },
});

const vaultScanOnDeviceConstraint = {
  type: "object",
  properties: {
    documentType: { type: "string" },
    offlineQuickSummary: { type: "string" },
    entities: {
      type: "array",
      items: {
        type: "object",
        properties: {
          original: { type: "string" },
          category: { type: "string", enum: PII_CATEGORIES },
        },
        required: ["original", "category"],
      },
    },
  },
  required: ["documentType", "offlineQuickSummary", "entities"],
};

const strategyBriefCloudSchema = Schema.object({
  properties: {
    riskScore: Schema.integer(),
    verdict: Schema.enumString({
      enum: ["SAFE_TO_SIGN", "REVIEW_CAREFULLY", "HIGH_RISK_NEGOTIATE"],
    }),
    executiveSummary: Schema.string(),
    redFlags: Schema.array({
      items: Schema.object({
        properties: {
          title: Schema.string(),
          severity: Schema.enumString({ enum: ["HIGH", "MEDIUM", "LOW"] }),
          excerpt: Schema.string(),
          riskExplanation: Schema.string(),
          suggestedRewrite: Schema.string(),
        },
      }),
    }),
    keyObligations: Schema.array({ items: Schema.string() }),
    negotiationPoints: Schema.array({ items: Schema.string() }),
  },
});

const strategyBriefOnDeviceConstraint = {
  type: "object",
  properties: {
    riskScore: { type: "integer" },
    verdict: {
      type: "string",
      enum: ["SAFE_TO_SIGN", "REVIEW_CAREFULLY", "HIGH_RISK_NEGOTIATE"],
    },
    executiveSummary: { type: "string" },
    redFlags: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          severity: { type: "string", enum: ["HIGH", "MEDIUM", "LOW"] },
          excerpt: { type: "string" },
          riskExplanation: { type: "string" },
          suggestedRewrite: { type: "string" },
        },
        required: ["title", "severity", "excerpt", "riskExplanation", "suggestedRewrite"],
      },
    },
    keyObligations: { type: "array", items: { type: "string" } },
    negotiationPoints: { type: "array", items: { type: "string" } },
  },
  required: [
    "riskScore",
    "verdict",
    "executiveSummary",
    "redFlags",
    "keyObligations",
    "negotiationPoints",
  ],
};

// ============================================================================
// Normalization & Safe JSON Helpers (Rules 6 & 7)
// ============================================================================

export function normalizeInferenceSource(raw: string | undefined): NormalizedSource {
  if (!raw) return "UNKNOWN";
  const upper = raw.toUpperCase();
  if (upper === "ON_DEVICE") return "ON_DEVICE";
  if (upper === "IN_CLOUD") return "IN_CLOUD";
  return "UNKNOWN";
}

function modelLabelForSource(source: NormalizedSource): string {
  if (source === "ON_DEVICE") return "Gemini Nano 4 (On-Device)";
  if (source === "IN_CLOUD") return `${CLOUD_MODEL} (Cloud)`;
  return "Firebase AI Logic (Hybrid)";
}

function requestedModeLabel(mode: InferenceMode): string {
  return String(mode).toUpperCase();
}

function createTelemetryId(): string {
  return `evt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Strips markdown code fences and safely parses JSON even if a model wraps its
 * response in ```json ... ``` or trailing prose.
 */
function safeParseJson<T>(rawText: string, fallback: T): T {
  const trimmed = rawText.trim();
  if (!trimmed) return fallback;

  const candidates: string[] = [trimmed];

  // Strip ```json ... ``` fences
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fencedMatch?.[1]) {
    candidates.push(fencedMatch[1].trim());
  }

  // Extract outermost {...} object
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate) as T;
      if (parsed && typeof parsed === "object") {
        return parsed;
      }
    } catch {
      // Try next candidate
    }
  }

  return fallback;
}

export class TaintGuardError extends Error {
  readonly leakedTokens: string[];
  constructor(leakedTokens: string[]) {
    super(
      `Taint Guard aborted cloud transmission: ${leakedTokens.length} raw PII item(s) still detected in payload.`
    );
    this.name = "TaintGuardError";
    this.leakedTokens = leakedTokens;
  }
}

// ============================================================================
// Stage 1c: Multimodal Document Photo OCR (Single-Turn Only)
// ============================================================================

export async function extractTextFromDocumentImage(
  base64Data: string,
  mimeType: "image/png" | "image/jpeg",
  policy: PrivacyPolicy
): Promise<{ extractedText: string; telemetry: TelemetryEvent }> {
  const ai = getFirebaseAI();
  const mode =
    policy === "STRICT_LOCAL"
      ? InferenceMode.ONLY_ON_DEVICE
      : InferenceMode.PREFER_ON_DEVICE;

  // Rule 4: Do NOT set thinkingBudget, thinkingConfig, topK, or temperature on gemini-4-hydrogen
  const model = getGenerativeModel(ai, {
    mode,
    inCloudParams: {
      model: CLOUD_MODEL,
    },
    onDeviceParams: {
      createOptions: {
        expectedInputs: [{ type: "text", languages: ["en"] }, { type: "image" }],
        expectedOutputs: [{ type: "text", languages: ["en"] }],
      },
    },
  });

  const prompt =
    "Transcribe ALL visible text from this document image faithfully, preserving paragraph breaks, headings, monetary amounts, names, dates, and IDs. Output ONLY the transcribed plain text with no commentary.";

  const startedAt = performance.now();
  const result = await model.generateContent([
    prompt,
    {
      type: "inlineData",
      inlineData: {
        data: base64Data,
        mimeType,
      },
    },
  ]);
  const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));
  const actualSource = normalizeInferenceSource(result.response.inferenceSource);
  const extractedText = result.response.text().trim();

  const telemetry: TelemetryEvent = {
    id: createTelemetryId(),
    timestamp: new Date().toISOString(),
    stage: "OFFLINE_OCR",
    requestedMode: requestedModeLabel(mode),
    actualSource,
    modelLabel: modelLabelForSource(actualSource),
    latencyMs,
    piiBlockedCount: 0,
    taintCheckPassed: actualSource === "ON_DEVICE",
    payloadSnippet: `[Image OCR: ${mimeType}, ${Math.round((base64Data.length * 3) / 4 / 1024)} KB]`,
    fullPayload: `Multimodal image OCR request (${mimeType}) processed via ${actualSource}.`,
  };

  return { extractedText, telemetry };
}

// ============================================================================
// Stage 1a / 1b: Local Privacy Vault Scan & PII Redaction
// ============================================================================

interface RawVaultScanJson {
  documentType?: string;
  offlineQuickSummary?: string;
  entities?: Array<{ original?: string; category?: string }>;
}

export async function runVaultScan(
  rawText: string,
  policy: PrivacyPolicy
): Promise<{ scan: VaultScanResult; telemetry: TelemetryEvent }> {
  const ai = getFirebaseAI();
  const mode =
    policy === "STRICT_LOCAL"
      ? InferenceMode.ONLY_ON_DEVICE
      : InferenceMode.PREFER_ON_DEVICE;

  // Rule 4 & Rule 6: Dual structured output config, no unsupported Gemini 4 params
  const model = getGenerativeModel(ai, {
    mode,
    inCloudParams: {
      model: CLOUD_MODEL,
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: vaultScanCloudSchema,
      },
    },
    onDeviceParams: {
      createOptions: {
        expectedInputs: [{ type: "text", languages: ["en"] }],
        expectedOutputs: [{ type: "text", languages: ["en"] }],
      },
      promptOptions: {
        responseConstraint: vaultScanOnDeviceConstraint,
      },
    },
  });

  const prompt = `You are a strict Privacy Vault PII extractor. Analyze the document below and return ONLY valid JSON matching the schema.
Rules:
1. "documentType": concise label (e.g. "Freelance Contract", "Job Offer", "Medical Notice", "NDA").
2. "offlineQuickSummary": 2-3 clear sentences summarizing the document's core purpose and key concern WITHOUT repeating any personal names, salaries, emails, phone numbers, addresses, or IDs (use generic terms like "the contractor", "the client", "the patient").
3. "entities": list EVERY personally identifiable or confidential entity verbatim as it appears in the text:
   - PERSON: full names of people
   - ORG: company, hospital, insurer, or organization names
   - MONEY: salaries, fees, bonuses, billed amounts
   - ID_NUMBER: SSNs, bank accounts, IBANs, policy numbers, claim IDs
   - CONTACT: emails, phone numbers
   - ADDRESS: physical street/city addresses
   - DATE: dates of birth or exact effective/deadline dates

DOCUMENT:
${rawText}`;

  const startedAt = performance.now();
  const result = await model.generateContent(prompt);
  const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));
  const actualSource = normalizeInferenceSource(result.response.inferenceSource);
  const responseText = result.response.text();

  const parsed = safeParseJson<RawVaultScanJson>(responseText, {
    documentType: "Sensitive Document",
    offlineQuickSummary:
      "Document scanned locally. Sensitive identifiers have been masked with deterministic tokens prior to any cloud review.",
    entities: [],
  });

  const aiEntities: RawDetectedEntity[] = Array.isArray(parsed.entities)
    ? parsed.entities
        .filter(
          (item): item is { original: string; category: PiiCategory } =>
            typeof item?.original === "string" &&
            typeof item?.category === "string" &&
            (PII_CATEGORIES as string[]).includes(item.category)
        )
        .map((item) => ({
          original: item.original,
          category: item.category,
        }))
    : [];

  // Merge AI entities with deterministic regex backup + run Taint Guard
  const redaction = buildRedactionVault(rawText, aiEntities);

  const documentType =
    typeof parsed.documentType === "string" && parsed.documentType.trim().length > 0
      ? parsed.documentType.trim().slice(0, 100)
      : "Confidential Document";

  const rawSummary =
    typeof parsed.offlineQuickSummary === "string" &&
    parsed.offlineQuickSummary.trim().length > 0
      ? parsed.offlineQuickSummary.trim()
      : "Document scanned and sensitive entities replaced with local vault tokens.";

  // Also scrub any accidental PII from the quick summary using the same vault entities
  const scrubbedSummary = buildRedactionVault(rawSummary, aiEntities).sanitizedText;

  const scan: VaultScanResult = {
    extractedText: rawText,
    sanitizedText: redaction.sanitizedText,
    entities: redaction.entities,
    offlineQuickSummary: scrubbedSummary,
    documentType,
    taintCheckPassed: redaction.taintCheckPassed,
    leakedTokens: redaction.leakedTokens,
    inferenceSource: actualSource,
    latencyMs,
  };

  const telemetry: TelemetryEvent = {
    id: createTelemetryId(),
    timestamp: new Date().toISOString(),
    stage: "VAULT_REDACT",
    requestedMode: requestedModeLabel(mode),
    actualSource,
    modelLabel: modelLabelForSource(actualSource),
    latencyMs,
    piiBlockedCount: redaction.entities.length,
    taintCheckPassed: redaction.taintCheckPassed,
    payloadSnippet:
      actualSource === "ON_DEVICE"
        ? `[100% LOCAL MEMORY — 0 bytes sent to network] ${rawText.slice(0, 180)}`
        : `[Compatibility Hybrid Fallback] ${rawText.slice(0, 200)}`,
    fullPayload:
      actualSource === "ON_DEVICE"
        ? "Processed strictly inside Chrome on-device Gemini Nano 4 runtime. Zero bytes left the browser."
        : rawText,
  };

  return { scan, telemetry };
}

// ============================================================================
// Stage 2: Cloud Strategic Risk Analysis (PREFER_IN_CLOUD with Offline Fallback)
// ============================================================================

interface RawStrategyBriefJson {
  riskScore?: number;
  verdict?: string;
  executiveSummary?: string;
  redFlags?: Array<Partial<RedFlagClause>>;
  keyObligations?: string[];
  negotiationPoints?: string[];
}

function clampRiskScore(value: unknown): number {
  const num = typeof value === "number" && Number.isFinite(value) ? Math.round(value) : 50;
  return Math.max(0, Math.min(100, num));
}

function normalizeVerdict(
  value: unknown,
  riskScore: number
): StrategyBriefResult["verdict"] {
  if (
    value === "SAFE_TO_SIGN" ||
    value === "REVIEW_CAREFULLY" ||
    value === "HIGH_RISK_NEGOTIATE"
  ) {
    return value;
  }
  if (riskScore >= 65) return "HIGH_RISK_NEGOTIATE";
  if (riskScore >= 35) return "REVIEW_CAREFULLY";
  return "SAFE_TO_SIGN";
}

export async function runCloudStrategyBrief(
  vaultScan: VaultScanResult
): Promise<{ brief: StrategyBriefResult; telemetry: TelemetryEvent }> {
  // Hard Taint Guard gate: NEVER transmit if any raw PII remains in sanitizedText
  const taintCheck = verifyZeroPiiLeak(vaultScan.sanitizedText, vaultScan.entities);
  if (!taintCheck.passed) {
    throw new TaintGuardError(taintCheck.leaked);
  }

  const ai = getFirebaseAI();
  const mode = InferenceMode.PREFER_IN_CLOUD;

  // Rule 4 & Rule 6: PREFER_IN_CLOUD uses gemini-4-hydrogen when online,
  // and gracefully falls back to on-device Gemini Nano 4 when offline!
  const model = getGenerativeModel(ai, {
    mode,
    inCloudParams: {
      model: CLOUD_MODEL,
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: strategyBriefCloudSchema,
      },
    },
    onDeviceParams: {
      createOptions: {
        expectedInputs: [{ type: "text", languages: ["en"] }],
        expectedOutputs: [{ type: "text", languages: ["en"] }],
      },
      promptOptions: {
        responseConstraint: strategyBriefOnDeviceConstraint,
      },
    },
  });

  const sanitizedPayload = vaultScan.sanitizedText;
  const prompt = `You are a sharp, practical senior contract & policy risk strategist.
Review the REDACTED document below. Notice that sensitive PII has been replaced with bracketed tokens like [PERSON_1], [ORG_1], [MONEY_1], [ID_NUMBER_1], [DATE_1].
CRITICAL: Keep those exact bracketed tokens verbatim whenever referencing those entities in your response so the client can locally re-hydrate them later.

Return ONLY valid JSON matching the schema:
- "riskScore": integer 0 (completely safe) to 100 (critical traps/risks).
- "verdict": "SAFE_TO_SIGN", "REVIEW_CAREFULLY", or "HIGH_RISK_NEGOTIATE".
- "executiveSummary": concise 2-3 sentence executive assessment referencing tokens verbatim.
- "redFlags": array of specific trap clauses, unfair obligations, hidden deadlines, or financial/legal exposures, each with:
  - "title": short headline
  - "severity": "HIGH", "MEDIUM", or "LOW"
  - "excerpt": short verbatim quote from the redacted document (keeping tokens intact)
  - "riskExplanation": plain-English explanation of why this hurts the signer/recipient
  - "suggestedRewrite": concrete fairer clause wording or appeal action the user can propose
- "keyObligations": 3-5 concise bullet points of binding obligations/deadlines.
- "negotiationPoints": 3-5 copy-pasteable, calm, leverage-focused negotiation talking points.

REDACTED DOCUMENT (${vaultScan.documentType}):
${sanitizedPayload}`;

  const startedAt = performance.now();
  const result = await model.generateContent(prompt);
  const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));
  const actualSource = normalizeInferenceSource(result.response.inferenceSource);
  const responseText = result.response.text();

  const parsed = safeParseJson<RawStrategyBriefJson>(responseText, {
    riskScore: 55,
    verdict: "REVIEW_CAREFULLY",
    executiveSummary:
      "Strategic review completed. Inspect the highlighted obligations and clauses before signing or responding.",
    redFlags: [],
    keyObligations: [],
    negotiationPoints: [],
  });

  const riskScore = clampRiskScore(parsed.riskScore);
  const verdict = normalizeVerdict(parsed.verdict, riskScore);

  const redFlags: RedFlagClause[] = Array.isArray(parsed.redFlags)
    ? parsed.redFlags
        .filter((rf) => rf && typeof rf.title === "string" && rf.title.trim().length > 0)
        .slice(0, 20)
        .map((rf) => ({
          title: String(rf.title).trim(),
          severity:
            rf.severity === "HIGH" || rf.severity === "MEDIUM" || rf.severity === "LOW"
              ? rf.severity
              : "MEDIUM",
          excerpt: typeof rf.excerpt === "string" ? rf.excerpt.trim() : "",
          riskExplanation:
            typeof rf.riskExplanation === "string" ? rf.riskExplanation.trim() : "",
          suggestedRewrite:
            typeof rf.suggestedRewrite === "string" ? rf.suggestedRewrite.trim() : "",
        }))
    : [];

  const keyObligations = Array.isArray(parsed.keyObligations)
    ? parsed.keyObligations
        .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
        .slice(0, 20)
    : [];

  const negotiationPoints = Array.isArray(parsed.negotiationPoints)
    ? parsed.negotiationPoints
        .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
        .slice(0, 20)
    : [];

  const brief: StrategyBriefResult = {
    riskScore,
    verdict,
    executiveSummary:
      typeof parsed.executiveSummary === "string" && parsed.executiveSummary.trim().length > 0
        ? parsed.executiveSummary.trim()
        : "Review completed on sanitized document tokens.",
    redFlags,
    keyObligations,
    negotiationPoints,
    inferenceSource: actualSource,
    latencyMs,
    cloudPayloadSent: sanitizedPayload,
  };

  const telemetry: TelemetryEvent = {
    id: createTelemetryId(),
    timestamp: new Date().toISOString(),
    stage: "CLOUD_STRATEGY",
    requestedMode: requestedModeLabel(mode),
    actualSource,
    modelLabel: modelLabelForSource(actualSource),
    latencyMs,
    piiBlockedCount: vaultScan.entities.length,
    taintCheckPassed: true,
    payloadSnippet: sanitizedPayload.slice(0, 240),
    fullPayload: sanitizedPayload,
  };

  return { brief, telemetry };
}
