import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
} from "firebase/firestore";
import { dbInstance, ensureAnonymousUser } from "./firebase";
import type { SavedBriefRecord, StrategyBriefResult, VaultScanResult } from "../types/vault";

function clampStr(value: string, maxLen: number): string {
  const trimmed = value.trim();
  return trimmed.length > maxLen ? trimmed.slice(0, maxLen) : trimmed;
}

/**
 * Saves ONLY the sanitized text and strategy brief to Cloud Firestore under
 * `users/{uid}/briefs/{briefId}`. Raw PII, extractedText, entities, and
 * cloudPayloadSent are strictly excluded to match firestore.rules and zero-leak guarantees.
 */
export async function saveSanitizedBrief(
  scan: VaultScanResult,
  brief: StrategyBriefResult
): Promise<SavedBriefRecord | null> {
  if (!dbInstance) return null;
  const user = await ensureAnonymousUser();
  if (!user) return null;

  const briefsCol = collection(dbInstance, "users", user.uid, "briefs");
  const docRef = doc(briefsCol);

  const safeRiskScore = Math.max(0, Math.min(100, Math.round(brief.riskScore)));
  const safeDocumentType = clampStr(scan.documentType || "Confidential Document", 120);
  const safeSanitizedText = clampStr(scan.sanitizedText || "[REDACTED]", 100000);

  const record: SavedBriefRecord = {
    id: docRef.id,
    createdAt: Date.now(),
    documentType: safeDocumentType,
    riskScore: safeRiskScore,
    verdict: brief.verdict,
    sanitizedText: safeSanitizedText,
    piiRedactedCount: Math.max(0, Math.min(10000, scan.entities.length)),
    brief: {
      riskScore: safeRiskScore,
      verdict: brief.verdict,
      executiveSummary: clampStr(brief.executiveSummary || "Summary ready.", 10000),
      redFlags: brief.redFlags.slice(0, 50).map((rf) => ({
        title: clampStr(rf.title, 300),
        severity: rf.severity,
        excerpt: clampStr(rf.excerpt, 2000),
        riskExplanation: clampStr(rf.riskExplanation, 2000),
        suggestedRewrite: clampStr(rf.suggestedRewrite, 2000),
      })),
      keyObligations: brief.keyObligations
        .slice(0, 50)
        .map((item) => clampStr(item, 1000)),
      negotiationPoints: brief.negotiationPoints
        .slice(0, 50)
        .map((item) => clampStr(item, 1000)),
      inferenceSource: brief.inferenceSource,
      latencyMs: Math.max(0, Math.round(brief.latencyMs)),
    },
  };

  await setDoc(docRef, record);
  return record;
}

export async function loadSanitizedBriefs(maxItems = 25): Promise<SavedBriefRecord[]> {
  if (!dbInstance) return [];
  const user = await ensureAnonymousUser();
  if (!user) return [];

  const briefsCol = collection(dbInstance, "users", user.uid, "briefs");
  const q = query(briefsCol, orderBy("createdAt", "desc"), limit(maxItems));
  const snapshot = await getDocs(q);

  return snapshot.docs.map((snap) => snap.data() as SavedBriefRecord);
}

export async function deleteSanitizedBrief(briefId: string): Promise<void> {
  if (!dbInstance) return;
  const user = await ensureAnonymousUser();
  if (!user) return;

  const docRef = doc(dbInstance, "users", user.uid, "briefs", briefId);
  await deleteDoc(docRef);
}
