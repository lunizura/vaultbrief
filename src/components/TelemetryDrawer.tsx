import { useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  Cpu,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { renderHighlightedTokens } from "./VaultRedactionView";
import type { TelemetryEvent } from "../types/vault";

interface TelemetryDrawerProps {
  isOpen: boolean;
  events: TelemetryEvent[];
  focusedEventId: string | null;
  onClose: () => void;
  onClear: () => void;
}

function stageLabel(stage: TelemetryEvent["stage"]): string {
  switch (stage) {
    case "VAULT_REDACT":
      return "Stage 1 · Vault Redact";
    case "OFFLINE_OCR":
      return "Stage 1 · Multimodal OCR";
    case "CLOUD_STRATEGY":
      return "Stage 2 · Strategy Brief";
  }
}

export function TelemetryDrawer({
  isOpen,
  events,
  focusedEventId,
  onClose,
  onClear,
}: TelemetryDrawerProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    if (focusedEventId) {
      setExpandedId(focusedEventId);
    }
  }, [focusedEventId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const onDeviceCount = events.filter((e) => e.actualSource === "ON_DEVICE").length;
  const inCloudCount = events.filter((e) => e.actualSource === "IN_CLOUD").length;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Hybrid AI Telemetry Ledger"
    >
      <div className="absolute inset-0" onClick={onClose} />

      <aside className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-slate-800 bg-slate-950 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-400">
              <Activity className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Hybrid AI Telemetry Ledger
              </h2>
              <p className="text-xs text-slate-400">
                Verifiable SDK <code className="text-slate-300">inferenceSource</code> &amp;
                outbound payload audit
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {events.length > 0 && (
              <button
                type="button"
                onClick={onClear}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-800 px-2.5 py-1.5 text-xs text-slate-400 transition hover:border-slate-700 hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close telemetry ledger"
              className="cursor-pointer rounded-lg border border-slate-800 p-1.5 text-slate-400 transition hover:border-slate-700 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Metrics Summary */}
        <div className="grid grid-cols-3 gap-2.5 border-b border-slate-800/80 bg-slate-900/50 px-5 py-3">
          <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
            <span className="block text-[10px] uppercase tracking-wider text-slate-500">
              On-Device
            </span>
            <span className="mt-0.5 block font-mono text-lg font-semibold text-emerald-400">
              {onDeviceCount}
            </span>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
            <span className="block text-[10px] uppercase tracking-wider text-slate-500">
              In-Cloud
            </span>
            <span className="mt-0.5 block font-mono text-lg font-semibold text-indigo-400">
              {inCloudCount}
            </span>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
            <span className="block text-[10px] uppercase tracking-wider text-slate-500">
              Total Calls
            </span>
            <span className="mt-0.5 block font-mono text-lg font-semibold text-slate-100">
              {events.length}
            </span>
          </div>
        </div>

        {/* Event Stream */}
        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {events.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 py-14 text-center">
              <ShieldCheck className="h-8 w-8 text-slate-600" />
              <p className="mt-3 text-sm font-medium text-slate-300">No AI calls recorded yet</p>
              <p className="mt-1 max-w-xs text-xs text-slate-500">
                Run Stage 1 or Stage 2 to inspect exact Firebase AI Logic routing, latency, and
                zero-PII outbound payloads.
              </p>
            </div>
          ) : (
            events.map((evt) => {
              const isExpanded = expandedId === evt.id;
              const isOnDevice = evt.actualSource === "ON_DEVICE";
              return (
                <div
                  key={evt.id}
                  className={`rounded-xl border transition ${
                    isExpanded
                      ? "border-indigo-500/45 bg-slate-900/95"
                      : "border-slate-800 bg-slate-900/60 hover:border-slate-700"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : evt.id)}
                    className="flex w-full cursor-pointer items-start justify-between gap-3 p-3.5 text-left"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold ${
                            isOnDevice
                              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                              : "border-indigo-500/40 bg-indigo-500/15 text-indigo-300"
                          }`}
                        >
                          {isOnDevice ? (
                            <Cpu className="h-3 w-3" />
                          ) : (
                            <Cloud className="h-3 w-3" />
                          )}
                          {evt.actualSource}
                        </span>
                        <span className="text-xs font-semibold text-slate-100">
                          {stageLabel(evt.stage)}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {evt.latencyMs}ms
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-400">
                        <span>mode: {evt.requestedMode}</span>
                        <span>·</span>
                        <span>{evt.modelLabel}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        {evt.taintCheckPassed ? (
                          <span className="inline-flex items-center gap-1 text-emerald-400">
                            <CheckCircle2 className="h-3 w-3" />
                            0 raw PII bytes verified ({evt.piiBlockedCount} masked)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-400">
                            <ShieldAlert className="h-3 w-3" />
                            Compatibility fallback used
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1.5">
                      <span className="font-mono text-[10px] text-slate-500">
                        {new Date(evt.timestamp).toLocaleTimeString()}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-slate-400" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-slate-800 px-3.5 py-3">
                      <div className="mb-1.5 flex items-center justify-between">
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Exact Model Payload Inspected
                        </span>
                        <span className="font-mono text-[10px] text-emerald-400">
                          {isOnDevice ? "Local Memory Only" : "Transmitted Tokenized Payload"}
                        </span>
                      </div>
                      <div className="max-h-64 overflow-auto whitespace-pre-wrap rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
                        {renderHighlightedTokens(evt.fullPayload || evt.payloadSnippet)}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
