import { useEffect } from "react";
import {
  Clock,
  Database,
  History,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import type { SavedBriefRecord } from "../types/vault";

interface HistorySidebarProps {
  isOpen: boolean;
  records: SavedBriefRecord[];
  isLoading: boolean;
  error: string | null;
  onClose: () => void;
  onRefresh: () => void;
  onSelectRecord: (record: SavedBriefRecord) => void;
  onDeleteRecord: (id: string) => void;
}

function riskPillClass(score: number): string {
  if (score >= 65) return "border-rose-500/40 bg-rose-500/15 text-rose-300";
  if (score >= 35) return "border-amber-500/40 bg-amber-500/15 text-amber-300";
  return "border-emerald-500/40 bg-emerald-500/15 text-emerald-300";
}

export function HistorySidebar({
  isOpen,
  records,
  isLoading,
  error,
  onClose,
  onRefresh,
  onSelectRecord,
  onDeleteRecord,
}: HistorySidebarProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Sanitized Brief History"
    >
      <div className="absolute inset-0" onClick={onClose} />

      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-800 bg-slate-950 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <History className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Sanitized Brief History
              </h2>
              <p className="text-xs text-slate-400">
                Cloud Firestore · Anonymous Auth isolated
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              aria-label="Refresh history"
              className="cursor-pointer rounded-lg border border-slate-800 p-1.5 text-slate-400 transition hover:border-slate-700 hover:text-white disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close history sidebar"
              className="cursor-pointer rounded-lg border border-slate-800 p-1.5 text-slate-400 transition hover:border-slate-700 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Zero-PII Guarantee Note */}
        <div className="border-b border-slate-800/80 bg-emerald-500/5 px-5 py-3 text-xs text-emerald-200/90">
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              <strong>Zero-Leak Storage:</strong> Only redacted token text and risk briefs are
              saved under <code className="text-emerald-300">users/&#123;uid&#125;/briefs</code>.
              Raw personal details are never persisted to Firestore.
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-2.5 overflow-y-auto p-5">
          {error && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          {isLoading && records.length === 0 ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading sanitized history…
            </div>
          ) : records.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 py-14 text-center">
              <Database className="h-8 w-8 text-slate-600" />
              <p className="mt-3 text-sm font-medium text-slate-300">No saved briefs yet</p>
              <p className="mt-1 max-w-xs text-xs text-slate-500">
                Complete a Stage 2 Strategy Brief to automatically archive a zero-PII record to
                your private Firestore vault.
              </p>
            </div>
          ) : (
            records.map((rec) => (
              <div
                key={rec.id}
                className="group rounded-xl border border-slate-800 bg-slate-900/75 p-3.5 transition hover:border-emerald-500/35 hover:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectRecord(rec)}
                    className="flex-1 cursor-pointer text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-slate-100 group-hover:text-emerald-300">
                        {rec.documentType}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold ${riskPillClass(rec.riskScore)}`}
                      >
                        Risk {rec.riskScore}/100
                      </span>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-slate-400">
                      {rec.brief.executiveSummary}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-[10px] text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {new Date(rec.createdAt).toLocaleString()}
                      </span>
                      <span>·</span>
                      <span>{rec.piiRedactedCount} PII masked</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteRecord(rec.id)}
                    aria-label={`Delete ${rec.documentType}`}
                    className="cursor-pointer rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-500/10 hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}
