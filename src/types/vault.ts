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
  extractedText: string; // Raw text (or OCR text extracted locally from image)
  sanitizedText: string; // Text with all PII replaced by tokens
  entities: PiiEntity[];
  offlineQuickSummary: string; // 2-3 sentence summary generated on-device
  documentType: string; // e.g. "Freelance Contract", "Job Offer", "Medical Notice"
  taintCheckPassed: boolean; // True only if 0 raw PII originals remain in sanitizedText
  leakedTokens?: string[]; // Non-empty only if Taint Guard aborted a leak
  inferenceSource: NormalizedSource;
  latencyMs: number;
}

export interface RedFlagClause {
  title: string;
  severity: "HIGH" | "MEDIUM" | "LOW";
  excerpt: string; // Quote using sanitized tokens
  riskExplanation: string;
  suggestedRewrite: string;
}

export interface StrategyBriefResult {
  riskScore: number; // 0 (safe) to 100 (critical risk)
  verdict: "SAFE_TO_SIGN" | "REVIEW_CAREFULLY" | "HIGH_RISK_NEGOTIATE";
  executiveSummary: string;
  redFlags: RedFlagClause[];
  keyObligations: string[];
  negotiationPoints: string[];
  inferenceSource: NormalizedSource;
  latencyMs: number;
  cloudPayloadSent: string; // Exact sanitized string transmitted (for Telemetry Proof)
}

export interface TelemetryEvent {
  id: string;
  timestamp: string;
  stage: "VAULT_REDACT" | "OFFLINE_OCR" | "CLOUD_STRATEGY";
  requestedMode: string; // e.g. "ONLY_ON_DEVICE" | "PREFER_ON_DEVICE" | "PREFER_IN_CLOUD"
  actualSource: NormalizedSource; // Normalized SDK inferenceSource
  modelLabel: string; // "Gemini Nano 4 (On-Device)" | "gemini-4-hydrogen (Cloud)"
  latencyMs: number;
  piiBlockedCount: number;
  taintCheckPassed: boolean;
  payloadSnippet: string; // First 240 chars sent to model
  fullPayload?: string; // Full sanitized payload for modal/drawer inspection
}

export interface SavedBriefRecord {
  id: string;
  createdAt: number;
  documentType: string;
  riskScore: number;
  verdict: StrategyBriefResult["verdict"];
  sanitizedText: string; // NEVER save raw PII to Firestore!
  brief: Omit<StrategyBriefResult, "cloudPayloadSent">;
  piiRedactedCount: number;
}

export type NanoAvailability =
  | "available"
  | "downloadable"
  | "downloading"
  | "unavailable"
  | "checking";

export interface NanoStatusState {
  availability: NanoAvailability;
  multimodalAvailable: boolean;
  downloadProgress: number | null; // 0..100 when downloading
  error: string | null;
}

export interface SampleDocument {
  id: string;
  label: string;
  shortTag: string;
  category: string;
  description: string;
  content: string;
}

// Chrome Prompt API ambient declarations (guarded at runtime with typeof LanguageModel !== "undefined")
export interface ChromeLanguageModelMonitor {
  addEventListener(
    type: "downloadprogress",
    listener: (event: ProgressEvent & { loaded: number; total?: number }) => void
  ): void;
}

export interface ChromeLanguageModelCreateOptions {
  expectedInputs?: Array<{ type: "text" | "image" | "audio"; languages?: string[] }>;
  expectedOutputs?: Array<{ type: "text"; languages?: string[] }>;
  monitor?: (monitor: ChromeLanguageModelMonitor) => void;
  signal?: AbortSignal;
}

export interface ChromeLanguageModelSession {
  destroy?: () => void;
}

export interface ChromeLanguageModelStatic {
  availability(options?: ChromeLanguageModelCreateOptions): Promise<
    "available" | "downloadable" | "downloading" | "unavailable" | "readily" | "after-download" | "no"
  >;
  create(options?: ChromeLanguageModelCreateOptions): Promise<ChromeLanguageModelSession>;
}

declare global {
  // eslint-disable-next-line no-var
  var LanguageModel: ChromeLanguageModelStatic | undefined;
}
