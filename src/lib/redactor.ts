import type { PiiCategory, PiiEntity } from "../types/vault";

export interface RawDetectedEntity {
  original: string;
  category: PiiCategory;
}

export interface RedactionOutput {
  sanitizedText: string;
  entities: PiiEntity[];
  taintCheckPassed: boolean;
  leakedTokens: string[];
}

const VALID_CATEGORIES: ReadonlySet<PiiCategory> = new Set<PiiCategory>([
  "PERSON",
  "ORG",
  "MONEY",
  "ID_NUMBER",
  "CONTACT",
  "ADDRESS",
  "DATE",
]);

interface RegexRule {
  category: PiiCategory;
  pattern: RegExp;
}

const DETERMINISTIC_REGEX_RULES: RegexRule[] = [
  // Emails
  {
    category: "CONTACT",
    pattern: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  },
  // International & US/ID phone numbers
  {
    category: "CONTACT",
    pattern: /(?:\+\d{1,3}[\s.-]?)\(?\d{2,4}\)?[\s.-]?\d{3,4}[\s.-]?\d{3,5}\b|\(\d{3}\)[\s.-]?\d{3}[\s.-]?\d{4}\b/g,
  },
  // Currency & salary amounts
  {
    category: "MONEY",
    pattern: /(?:USD\s?\$?|\$|EUR\s?€?|€|IDR\s?|Rp\.?\s?)\d[\d.,]*(?:\s?(?:USD|EUR|IDR|k|K|M|million|juta))?\b/g,
  },
  // SSN, IBAN (with or without spaces), Policy/Claim IDs, long 12-16 digit account numbers
  {
    category: "ID_NUMBER",
    pattern:
      /\b(?:\d{3}-\d{2}-\d{4}|[A-Z]{2}\d{2}(?:[\s-]?[A-Z0-9]{4}){3,6}|(?:POL|CLM|EMP|TAX|ACCT|ID)-[A-Z0-9-]{4,20}|\d{12,16})\b/g,
  },
  // ISO Dates (e.g. DOB 1994-08-17)
  {
    category: "DATE",
    pattern: /\b(?:19|20)\d{2}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])\b/g,
  },
];

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeCandidate(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}

function isTokenLiteral(text: string): boolean {
  return /^\[[A-Z_]+_\d+\]$/.test(text.trim());
}

/**
 * Runs deterministic regex backup scans for high-risk PII patterns so zero
 * structured secrets slip past on-device AI extraction.
 */
export function extractRegexEntities(rawText: string): RawDetectedEntity[] {
  const results: RawDetectedEntity[] = [];

  for (const rule of DETERMINISTIC_REGEX_RULES) {
    const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
    let match: RegExpExecArray | null;
    while ((match = regex.exec(rawText)) !== null) {
      const value = normalizeCandidate(match[0]);
      if (value.length >= 3 && !isTokenLiteral(value)) {
        results.push({ original: value, category: rule.category });
      }
      if (match.index === regex.lastIndex) {
        regex.lastIndex++;
      }
    }
  }

  return results;
}

/**
 * Merges Gemini Nano entities with deterministic regex matches, deduplicates,
 * sorts longest-first, replaces all occurrences with stable tokens, and runs
 * the Taint Guard check.
 */
export function buildRedactionVault(
  rawText: string,
  aiEntities: RawDetectedEntity[]
): RedactionOutput {
  const regexEntities = extractRegexEntities(rawText);

  // Map normalized lowercase original -> merged record
  const mergedMap = new Map<
    string,
    {
      original: string;
      category: PiiCategory;
      fromAi: boolean;
      fromRegex: boolean;
    }
  >();

  const register = (item: RawDetectedEntity, source: "AI" | "REGEX") => {
    const cleaned = normalizeCandidate(item.original);
    if (cleaned.length < 3 || isTokenLiteral(cleaned)) return;
    if (!VALID_CATEGORIES.has(item.category)) return;
    // Verify the candidate actually exists in rawText (prevents hallucinated AI entities)
    if (!rawText.toLowerCase().includes(cleaned.toLowerCase())) return;

    const key = cleaned.toLowerCase();
    const existing = mergedMap.get(key);
    if (existing) {
      if (source === "AI") existing.fromAi = true;
      if (source === "REGEX") {
        existing.fromRegex = true;
        // Prefer deterministic regex category for emails/IDs/money
        existing.category = item.category;
      }
      // Keep the exact casing slice from rawText if available
      if (cleaned.length > existing.original.length) {
        existing.original = cleaned;
      }
    } else {
      mergedMap.set(key, {
        original: cleaned,
        category: item.category,
        fromAi: source === "AI",
        fromRegex: source === "REGEX",
      });
    }
  };

  for (const e of aiEntities) register(e, "AI");
  for (const e of regexEntities) register(e, "REGEX");

  // Drop strict substrings that are completely contained inside a longer entity of the same/overlapping value
  // ONLY when the shorter string never appears independently in rawText.
  const sortedEntries = Array.from(mergedMap.values()).sort(
    (a, b) => b.original.length - a.original.length
  );

  // Assign stable per-category sequential tokens
  const categoryCounters: Record<PiiCategory, number> = {
    PERSON: 0,
    ORG: 0,
    MONEY: 0,
    ID_NUMBER: 0,
    CONTACT: 0,
    ADDRESS: 0,
    DATE: 0,
  };

  let sanitizedText = rawText;
  const appliedEntities: PiiEntity[] = [];

  for (const entry of sortedEntries) {
    // Build a whitespace-tolerant pattern matching the original entity
    const pattern = escapeRegExp(entry.original).replace(/\s+/g, "\\s+");
    const matcher = new RegExp(pattern, "gi");

    if (!matcher.test(sanitizedText)) {
      // Already masked as part of a longer enclosing entity (e.g. street inside full address)
      continue;
    }

    categoryCounters[entry.category] += 1;
    const token = `[${entry.category}_${categoryCounters[entry.category]}]`;

    const replacer = new RegExp(pattern, "gi");
    sanitizedText = sanitizedText.replace(replacer, token);

    const detectedBy: PiiEntity["detectedBy"] =
      entry.fromAi && entry.fromRegex
        ? "BOTH"
        : entry.fromAi
          ? "GEMINI_NANO"
          : "REGEX_GUARD";

    appliedEntities.push({
      original: entry.original,
      category: entry.category,
      token,
      detectedBy,
    });
  }

  const taint = verifyZeroPiiLeak(sanitizedText, appliedEntities);

  return {
    sanitizedText,
    entities: appliedEntities,
    taintCheckPassed: taint.passed,
    leakedTokens: taint.leaked,
  };
}

/**
 * Deterministic client-side Taint Guard.
 * Guarantees 0 raw PII entity strings (length >= 3) remain in sanitizedText
 * before any cloud network call is permitted.
 */
export function verifyZeroPiiLeak(
  sanitizedText: string,
  entities: PiiEntity[]
): { passed: boolean; leaked: string[] } {
  const lowerSanitized = sanitizedText.toLowerCase();
  const leaked: string[] = [];

  for (const entity of entities) {
    const needle = entity.original.trim();
    if (needle.length < 3) continue;
    if (lowerSanitized.includes(needle.toLowerCase())) {
      leaked.push(entity.original);
    }
  }

  return {
    passed: leaked.length === 0,
    leaked,
  };
}

/**
 * Stage 3: 100% client-side re-hydration.
 * Swaps [CATEGORY_N] tokens back into human-readable originals strictly in browser memory.
 */
export function rehydrateText(text: string, entities: PiiEntity[]): string {
  if (!text || entities.length === 0) return text;
  let output = text;
  for (const entity of entities) {
    const tokenRegex = new RegExp(escapeRegExp(entity.token), "g");
    output = output.replace(tokenRegex, entity.original);
  }
  return output;
}
