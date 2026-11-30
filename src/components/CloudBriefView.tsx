import { useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  Copy,
  Cpu,
  Download,
  Eye,
  FileSearch,
  KeyRound,
  MessageSquareQuote,
  Scale,
  ShieldCheck,
} from "lucide-react";
import { rehydrateText } from "../lib/redactor";
import { renderHighlightedTokens } from "./VaultRedactionView";
import type { PiiEntity, StrategyBriefResult } from "../types/vault";

interface CloudBriefViewProps {
  brief: StrategyBriefResult;
  documentType: string;
  entities: PiiEntity[];
  isRehydrated: boolean;
  onToggleRehydrate: () => void;
  onInspectPayload: () => void;
  savedToFirestore: boolean;
}

function verdictMeta(verdict: StrategyBriefResult["verdict"]) {
  switch (verdict) {
    case "HIGH_RISK_NEGOTIATE":
      return {
        label: "High Risk — Negotiate Before Signing",
        badgeClass: "border-rose-500/40 bg-rose-500/15 text-rose-300",
        ringStroke: "#fb7185",
        scoreText: "text-rose-400",
      };
    case "REVIEW_CAREFULLY":
      return {
        label: "Review Carefully",
        badgeClass: "border-amber-500/40 bg-amber-500/15 text-amber-300",
        ringStroke: "#fbbf24",
        scoreText: "text-amber-400",
      };
    default:
      return {
        label: "Safe to Sign",
        badgeClass: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
        ringStroke: "#34d399",
        scoreText: "text-emerald-400",
      };
  }
}

function severityBadge(severity: "HIGH" | "MEDIUM" | "LOW") {
  switch (severity) {
    case "HIGH":
      return "border-rose-500/40 bg-rose-500/15 text-rose-300";
    case "MEDIUM":
      return "border-amber-500/40 bg-amber-500/15 text-amber-300";
    default:
      return "border-sky-500/40 bg-sky-500/15 text-sky-300";
  }
}

export function CloudBriefView({
  brief,
  documentType,
  entities,
  isRehydrated,
  onToggleRehydrate,
  onInspectPayload,
  savedToFirestore,
}: CloudBriefViewProps) {
  const [expandedFlags, setExpandedFlags] = useState<Record<number, boolean>>({ 0: true, 1: true });
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);
  const [copiedRewriteIdx, setCopiedRewriteIdx] = useState<number | null>(null);

  const meta = verdictMeta(brief.verdict);
  const isCloud = brief.inferenceSource === "IN_CLOUD";
  const canRehydrate = entities.length > 0;

  const formatText = (text: string) =>
    isRehydrated && canRehydrate ? rehydrateText(text, entities) : text;

  const renderRichText = (text: string) => {
    const transformed = formatText(text);
    return isRehydrated && canRehydrate ? transformed : renderHighlightedTokens(transformed);
  };

  // SVG circular gauge geometry
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const progressOffset = circumference - (brief.riskScore / 100) * circumference;

  const sortedFlags = [...brief.redFlags].sort((a, b) => {
    const rank = { HIGH: 0, MEDIUM: 1, LOW: 2 };
    return rank[a.severity] - rank[b.severity];
  });

  const buildMarkdownReport = () => {
    const modeLabel = isRehydrated && canRehydrate ? "Re-hydrated (Local)" : "Sanitized (Tokenized)";
    const lines: string[] = [
      `# VaultBrief Strategy Report — ${documentType}`,
      ``,
      `- **Risk Score:** ${brief.riskScore}/100`,
      `- **Verdict:** ${meta.label} (\`${brief.verdict}\`)`,
      `- **Inference Provenance:** \`${brief.inferenceSource}\` (${brief.latencyMs}ms)`,
      `- **Export View:** ${modeLabel}`,
      ``,
      `## Executive Summary`,
      formatText(brief.executiveSummary),
      ``,
      `## Red-Flag Clauses (${sortedFlags.length})`,
      ...sortedFlags.flatMap((rf, i) => [
        `### ${i + 1}. [${rf.severity}] ${formatText(rf.title)}`,
        rf.excerpt ? `> ${formatText(rf.excerpt)}` : "",
        ``,
        `**Why It Matters:** ${formatText(rf.riskExplanation)}`,
        ``,
        `**Suggested Replacement / Action:** ${formatText(rf.suggestedRewrite)}`,
        ``,
      ]),
      `## Key Obligations`,
      ...brief.keyObligations.map((ob) => `- ${formatText(ob)}`),
      ``,
      `## Negotiation Talking Points`,
      ...brief.negotiationPoints.map((pt, idx) => `${idx + 1}. ${formatText(pt)}`),
    ];
    return lines.filter((l) => l !== undefined).join("\n");
  };

  const handleCopyMarkdown = async () => {
    await navigator.clipboard.writeText(buildMarkdownReport());
    setCopiedMarkdown(true);
    setTimeout(() => setCopiedMarkdown(false), 2000);
  };

  const handleDownloadMarkdown = () => {
    const md = buildMarkdownReport();
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug = documentType.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    a.href = url;
    a.download = `vaultbrief-${slug || "report"}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyRewrite = async (idx: number, rewrite: string) => {
    await navigator.clipboard.writeText(formatText(rewrite));
    setCopiedRewriteIdx(idx);
    setTimeout(() => setCopiedRewriteIdx(null), 1800);
  };

  return (
    <section className="space-y-5 rounded-2xl border border-indigo-500/30 bg-slate-900/85 p-5 shadow-xl shadow-black/30">
      {/* Top Bar: Provenance, Re-hydration Toggle, Export Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-xl ${
              isCloud
                ? "bg-indigo-500/15 text-indigo-400"
                : "bg-emerald-500/15 text-emerald-400"
            }`}
          >
            {isCloud ? <Cloud className="h-5 w-5" /> : <Cpu className="h-5 w-5" />}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-50">
                Stage 2 &amp; 3 — Strategic Risk Brief
              </h2>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                  isCloud
                    ? "border-indigo-500/40 bg-indigo-500/15 text-indigo-300"
                    : "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                }`}
              >
                {brief.inferenceSource} · {brief.latencyMs}ms
              </span>
              {savedToFirestore && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                  <ShieldCheck className="h-3 w-3" />
                  Sanitized Brief Saved
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              {isCloud
                ? "Generated by gemini-4-hydrogen on zero-PII tokens only."
                : "Offline fallback: generated 100% locally on Chrome Gemini Nano 4."}
            </p>
          </div>
        </div>

        {/* Stage 3 Local Re-hydration Toggle + Exports */}
        <div className="flex flex-wrap items-center gap-2">
          {canRehydrate && (
            <button
              type="button"
              onClick={onToggleRehydrate}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                isRehydrated
                  ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-200"
                  : "border-slate-700 bg-slate-950 text-slate-200 hover:border-emerald-500/40 hover:text-emerald-300"
              }`}
              title="Swap sanitized tokens back to your real details strictly inside browser memory"
            >
              <KeyRound className="h-3.5 w-3.5" />
              {isRehydrated ? "Re-hydrated Locally" : "Re-hydrate Personal Details"}
            </button>
          )}

          <button
            type="button"
            onClick={onInspectPayload}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-indigo-500/35 bg-indigo-500/10 px-3 py-2 text-xs font-medium text-indigo-200 transition hover:bg-indigo-500/20"
          >
            <FileSearch className="h-3.5 w-3.5" />
            Inspect Exact Cloud Payload
          </button>

          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:text-white"
          >
            {copiedMarkdown ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy .md
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:text-white"
          >
            <Download className="h-3.5 w-3.5" />
            Export .md
          </button>
        </div>
      </div>

      {/* Re-hydration banner */}
      {isRehydrated && canRehydrate && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-200">
          <Eye className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>
            <strong>Stage 3 Local Re-hydration Active:</strong> Personal names, amounts, and IDs
            below were swapped back strictly inside browser RAM. The cloud model and Firestore
            history never received them.
          </span>
        </div>
      )}

      {/* Risk Score Gauge + Executive Summary */}
      <div className="grid grid-cols-1 items-center gap-5 rounded-xl border border-slate-800 bg-slate-950/80 p-5 md:grid-cols-[150px_1fr]">
        {/* Circular SVG Gauge */}
        <div className="flex flex-col items-center justify-center">
          <div className="relative flex h-28 w-28 items-center justify-center">
            <svg className="h-full w-full -rotate-90" viewBox="0 0 112 112">
              <circle
                cx="56"
                cy="56"
                r={radius}
                fill="none"
                stroke="#1e293b"
                strokeWidth="9"
              />
              <circle
                cx="56"
                cy="56"
                r={radius}
                fill="none"
                stroke={meta.ringStroke}
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={progressOffset}
                className="transition-all duration-700 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className={`font-mono text-2xl font-bold ${meta.scoreText}`}>
                {brief.riskScore}
              </span>
              <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                / 100 Risk
              </span>
            </div>
          </div>
        </div>

        {/* Verdict + Executive Summary */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${meta.badgeClass}`}
            >
              {brief.verdict === "HIGH_RISK_NEGOTIATE" ? (
                <AlertOctagon className="h-3.5 w-3.5" />
              ) : brief.verdict === "REVIEW_CAREFULLY" ? (
                <AlertTriangle className="h-3.5 w-3.5" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              {meta.label}
            </span>
            <span className="font-mono text-xs text-slate-500">{documentType}</span>
          </div>
          <p className="text-sm leading-relaxed text-slate-200">
            {renderRichText(brief.executiveSummary)}
          </p>
        </div>
      </div>

      {/* Red-Flag Clauses */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
            <AlertOctagon className="h-4 w-4 text-rose-400" />
            Red-Flag Clauses ({sortedFlags.length})
          </h3>
        </div>

        {sortedFlags.length === 0 ? (
          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-4 text-xs text-emerald-200">
            No major red-flag clauses detected in this document.
          </div>
        ) : (
          <div className="space-y-2.5">
            {sortedFlags.map((flag, idx) => {
              const isOpen = Boolean(expandedFlags[idx]);
              return (
                <div
                  key={`${flag.title}-${idx}`}
                  className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950/75 transition hover:border-slate-700"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedFlags((prev) => ({ ...prev, [idx]: !prev[idx] }))
                    }
                    className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${severityBadge(flag.severity)}`}
                      >
                        {flag.severity}
                      </span>
                      <span className="text-sm font-semibold text-slate-100">
                        {renderRichText(flag.title)}
                      </span>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="space-y-3 border-t border-slate-800/80 px-4 py-3.5 text-xs">
                      {flag.excerpt && (
                        <blockquote className="rounded-lg border-l-2 border-rose-500/60 bg-slate-900/90 px-3 py-2 font-mono text-[11px] leading-relaxed text-slate-300">
                          “{renderRichText(flag.excerpt)}”
                        </blockquote>
                      )}

                      <div>
                        <span className="font-semibold uppercase tracking-wider text-slate-400">
                          Why This Is Risky
                        </span>
                        <p className="mt-1 text-sm leading-relaxed text-slate-200">
                          {renderRichText(flag.riskExplanation)}
                        </p>
                      </div>

                      {flag.suggestedRewrite && (
                        <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-3">
                          <div className="mb-1.5 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                              Suggested Safer Rewrite / Action
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyRewrite(idx, flag.suggestedRewrite)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-200 hover:bg-emerald-500/20"
                            >
                              {copiedRewriteIdx === idx ? (
                                <>
                                  <Check className="h-3 w-3" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  Copy Clause
                                </>
                              )}
                            </button>
                          </div>
                          <p className="text-xs leading-relaxed text-emerald-100/90">
                            {renderRichText(flag.suggestedRewrite)}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Key Obligations + Negotiation Scripts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-4">
          <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
            <Scale className="h-4 w-4 text-sky-400" />
            Key Obligations &amp; Deadlines
          </h3>
          <ul className="space-y-2.5 text-xs leading-relaxed text-slate-200">
            {brief.keyObligations.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
                <span>{renderRichText(item)}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-4">
          <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
            <MessageSquareQuote className="h-4 w-4 text-indigo-400" />
            Negotiation Talking Points
          </h3>
          <ol className="space-y-2.5 text-xs leading-relaxed text-slate-200">
            {brief.negotiationPoints.map((point, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-indigo-500/15 font-mono text-[10px] font-bold text-indigo-300">
                  {idx + 1}
                </span>
                <span>{renderRichText(point)}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
