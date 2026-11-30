import { useState, type ReactNode } from "react";
import {
  CheckCircle2,
  Cloud,
  Columns2,
  Cpu,
  Eye,
  EyeOff,
  FileCode2,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  WifiOff,
} from "lucide-react";
import type { PiiCategory, VaultScanResult } from "../types/vault";

interface VaultRedactionViewProps {
  vaultScan: VaultScanResult;
  isOnline: boolean;
  isAnalyzingCloud: boolean;
  onRunCloudStrategy: () => void;
}

const CATEGORY_STYLES: Record<PiiCategory, string> = {
  PERSON: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
  ORG: "border-sky-500/40 bg-sky-500/15 text-sky-300",
  MONEY: "border-amber-500/40 bg-amber-500/15 text-amber-300",
  ID_NUMBER: "border-rose-500/40 bg-rose-500/15 text-rose-300",
  CONTACT: "border-violet-500/40 bg-violet-500/15 text-violet-300",
  ADDRESS: "border-teal-500/40 bg-teal-500/15 text-teal-300",
  DATE: "border-slate-500/40 bg-slate-500/20 text-slate-200",
};

const TOKEN_REGEX = /(\[(?:PERSON|ORG|MONEY|ID_NUMBER|CONTACT|ADDRESS|DATE)_\d+\])/g;

function categoryFromToken(token: string): PiiCategory {
  const match = token.match(/^\[([A-Z_]+)_\d+\]$/);
  const cat = match?.[1] as PiiCategory | undefined;
  return cat && cat in CATEGORY_STYLES ? cat : "ID_NUMBER";
}

export function renderHighlightedTokens(text: string): ReactNode[] {
  const parts = text.split(TOKEN_REGEX);
  return parts.map((part, idx) => {
    if (/^\[(?:PERSON|ORG|MONEY|ID_NUMBER|CONTACT|ADDRESS|DATE)_\d+\]$/.test(part)) {
      const cat = categoryFromToken(part);
      return (
        <span
          key={`${part}-${idx}`}
          className={`mx-0.5 inline-flex items-center rounded border px-1.5 py-0.25 font-mono text-[11px] font-semibold ${CATEGORY_STYLES[cat]}`}
        >
          {part}
        </span>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function VaultRedactionView({
  vaultScan,
  isOnline,
  isAnalyzingCloud,
  onRunCloudStrategy,
}: VaultRedactionViewProps) {
  const [viewMode, setViewMode] = useState<"split" | "sanitized" | "raw">("split");
  const [revealValues, setRevealValues] = useState(true);

  const isOnDevice = vaultScan.inferenceSource === "ON_DEVICE";

  return (
    <section className="space-y-4 rounded-2xl border border-emerald-500/25 bg-slate-900/80 p-5 shadow-xl shadow-black/25">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
            <ShieldCheck className="h-4.5 w-4.5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-100">
                Stage 1 — Local Privacy Vault Output
              </h2>
              <span className="rounded-full border border-slate-700 bg-slate-950 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
                {vaultScan.documentType}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              {vaultScan.entities.length} sensitive identifier
              {vaultScan.entities.length === 1 ? "" : "s"} masked with reversible local tokens.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold ${
              isOnDevice
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                : "border-indigo-500/40 bg-indigo-500/15 text-indigo-300"
            }`}
          >
            {isOnDevice ? <Cpu className="h-3.5 w-3.5" /> : <Cloud className="h-3.5 w-3.5" />}
            {vaultScan.inferenceSource} · {vaultScan.latencyMs}ms
          </span>
        </div>
      </div>

      {/* Taint Guard Certificate */}
      {vaultScan.taintCheckPassed ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                Taint Guard Verified · 0 Raw PII Bytes Remaining
              </p>
              <p className="text-xs text-emerald-100/80">
                Deterministic client-side scan confirmed none of the {vaultScan.entities.length} extracted
                PII values appear anywhere in the outbound sanitized document.
              </p>
            </div>
          </div>
          <span className="rounded-md border border-emerald-400/40 bg-emerald-950/70 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-300">
            SAFE FOR STAGE 2
          </span>
        </div>
      ) : (
        <div className="rounded-xl border border-rose-500/50 bg-rose-500/10 px-4 py-3">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-rose-300">
                Taint Guard Blocked Cloud Transmission
              </p>
              <p className="mt-0.5 text-xs text-rose-100/85">
                Residual raw PII was detected inside the sanitized text. Cloud transmission is aborted.
              </p>
              {vaultScan.leakedTokens && vaultScan.leakedTokens.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {vaultScan.leakedTokens.map((leak, idx) => (
                    <span
                      key={idx}
                      className="rounded border border-rose-500/50 bg-rose-950 px-2 py-0.5 font-mono text-[11px] text-rose-300"
                    >
                      {leak}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Instant Offline Quick Summary */}
      <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
        <div className="mb-1.5 flex items-center gap-2">
          <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Instant Offline Quick Summary
          </h3>
        </div>
        <p className="text-sm leading-relaxed text-slate-200">
          {renderHighlightedTokens(vaultScan.offlineQuickSummary)}
        </p>
      </div>

      {/* Diff View Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setViewMode("split")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium transition ${
              viewMode === "split"
                ? "bg-slate-800 text-white"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
            Side-by-Side Diff
          </button>
          <button
            type="button"
            onClick={() => setViewMode("sanitized")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium transition ${
              viewMode === "sanitized"
                ? "bg-emerald-500/20 text-emerald-300"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <FileCode2 className="h-3.5 w-3.5" />
            Sanitized Payload
          </button>
          <button
            type="button"
            onClick={() => setViewMode("raw")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium transition ${
              viewMode === "raw"
                ? "bg-slate-800 text-white"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Original (Local Only)
          </button>
        </div>

        <span className="font-mono text-[11px] text-slate-400">
          Outbound payload: {vaultScan.sanitizedText.length.toLocaleString()} chars (tokenized)
        </span>
      </div>

      {/* Side-by-Side / Tabbed Document Diff */}
      <div
        className={`grid gap-3 ${
          viewMode === "split" ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1"
        }`}
      >
        {(viewMode === "split" || viewMode === "raw") && (
          <div className="flex flex-col rounded-xl border border-slate-800 bg-slate-950/85">
            <div className="flex items-center justify-between border-b border-slate-800/80 px-3.5 py-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Original Document (Stays in Browser)
              </span>
              <span className="rounded bg-rose-500/10 px-1.5 py-0.5 font-mono text-[10px] text-rose-300">
                Contains Raw PII
              </span>
            </div>
            <pre className="max-h-72 overflow-auto whitespace-pre-wrap p-3.5 font-mono text-xs leading-relaxed text-slate-400">
              {vaultScan.extractedText}
            </pre>
          </div>
        )}

        {(viewMode === "split" || viewMode === "sanitized") && (
          <div className="flex flex-col rounded-xl border border-emerald-500/30 bg-slate-950/90">
            <div className="flex items-center justify-between border-b border-emerald-500/20 px-3.5 py-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                Sanitized Document (Cloud-Safe Payload)
              </span>
              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                0 PII Bytes
              </span>
            </div>
            <div className="max-h-72 overflow-auto whitespace-pre-wrap p-3.5 font-mono text-xs leading-relaxed text-slate-200">
              {renderHighlightedTokens(vaultScan.sanitizedText)}
            </div>
          </div>
        )}
      </div>

      {/* Local Token Map / PII Entity Inventory */}
      <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Local Vault Token Map ({vaultScan.entities.length} Entities Held in Browser Memory)
          </h3>
          <button
            type="button"
            onClick={() => setRevealValues((prev) => !prev)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:border-slate-700 hover:text-white"
          >
            {revealValues ? (
              <>
                <EyeOff className="h-3.5 w-3.5" />
                Mask Originals
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" />
                Show Originals
              </>
            )}
          </button>
        </div>

        {vaultScan.entities.length === 0 ? (
          <p className="text-xs text-slate-400">
            No personal identifiers were detected in this document.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="pb-2 pr-3 font-medium">Token</th>
                  <th className="pb-2 pr-3 font-medium">Category</th>
                  <th className="pb-2 pr-3 font-medium">Local Original Value</th>
                  <th className="pb-2 font-medium">Detected By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {vaultScan.entities.map((entity) => (
                  <tr key={entity.token} className="hover:bg-slate-900/60">
                    <td className="py-2 pr-3 font-mono">
                      <span
                        className={`inline-flex rounded border px-1.5 py-0.5 text-[11px] font-semibold ${CATEGORY_STYLES[entity.category]}`}
                      >
                        {entity.token}
                      </span>
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-slate-400">
                      {entity.category}
                    </td>
                    <td className="py-2 pr-3 font-mono text-slate-200">
                      {revealValues ? entity.original : "••••••••••"}
                    </td>
                    <td className="py-2">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 font-mono text-[10px] font-medium ${
                          entity.detectedBy === "BOTH"
                            ? "bg-emerald-500/15 text-emerald-300"
                            : entity.detectedBy === "GEMINI_NANO"
                              ? "bg-sky-500/15 text-sky-300"
                              : "bg-amber-500/15 text-amber-300"
                        }`}
                      >
                        {entity.detectedBy === "BOTH"
                          ? "Nano + Regex"
                          : entity.detectedBy === "GEMINI_NANO"
                            ? "AI Vault"
                            : "Regex Guard"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Stage 2 Trigger CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-4">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          {isOnline ? (
            <>
              <Cloud className="h-4 w-4 text-indigo-400" />
              <span>
                Stage 2 sends <strong className="text-slate-200">only tokenized text</strong> via{" "}
                <code className="rounded bg-slate-950 px-1.5 py-0.5 text-[11px] text-indigo-300">
                  PREFER_IN_CLOUD · gemini-4-hydrogen
                </code>
              </span>
            </>
          ) : (
            <>
              <WifiOff className="h-4 w-4 text-emerald-400" />
              <span>
                Offline detected —{" "}
                <code className="rounded bg-slate-950 px-1.5 py-0.5 text-[11px] text-emerald-300">
                  PREFER_IN_CLOUD
                </code>{" "}
                will fall back to on-device Gemini Nano 4
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          disabled={!vaultScan.taintCheckPassed || isAnalyzingCloud}
          onClick={onRunCloudStrategy}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold shadow-lg transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500 disabled:shadow-none ${
            isOnline
              ? "bg-indigo-500 text-white shadow-indigo-500/25 hover:bg-indigo-400 focus-visible:outline-indigo-400"
              : "bg-emerald-500 text-slate-950 shadow-emerald-500/25 hover:bg-emerald-400 focus-visible:outline-emerald-400"
          }`}
        >
          {isAnalyzingCloud ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {isOnline ? "Running Cloud Strategy Brief…" : "Running Offline Risk Scan…"}
            </>
          ) : isOnline ? (
            <>
              <Cloud className="h-4 w-4" />
              Stage 2: Send Sanitized Text to Cloud Analysis
            </>
          ) : (
            <>
              <Cpu className="h-4 w-4" />
              Stage 2: Run Offline Essential Risk Scan
            </>
          )}
        </button>
      </div>
    </section>
  );
}
