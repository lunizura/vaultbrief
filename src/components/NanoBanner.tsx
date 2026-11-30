import { useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Cloud,
  Cpu,
  Download,
  Loader2,
  RefreshCw,
} from "lucide-react";
import type { NanoStatusState, PrivacyPolicy } from "../types/vault";

interface NanoBannerProps {
  nanoStatus: NanoStatusState;
  policy: PrivacyPolicy;
  onPrepareNano: () => void;
  onRefreshNano: () => void;
  onSwitchToCompatibility: () => void;
}

export function NanoBanner({
  nanoStatus,
  policy,
  onPrepareNano,
  onRefreshNano,
  onSwitchToCompatibility,
}: NanoBannerProps) {
  const [showFlags, setShowFlags] = useState(false);

  if (nanoStatus.availability === "available" || nanoStatus.availability === "checking") {
    return null;
  }

  if (nanoStatus.availability === "downloadable" || nanoStatus.availability === "downloading") {
    const isDownloading = nanoStatus.availability === "downloading";
    const pct = nanoStatus.downloadProgress ?? 0;

    return (
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 rounded-lg bg-amber-500/15 p-1.5 text-amber-300">
              {isDownloading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Cpu className="h-4 w-4" />
              )}
            </div>
            <div>
              <p className="font-medium text-amber-200">
                {isDownloading
                  ? `Downloading Chrome Gemini Nano 4 on-device model (${pct}%)`
                  : "Chrome Gemini Nano 4 is ready to download for 100% offline local redaction"}
              </p>
              <p className="mt-0.5 text-xs text-amber-200/80">
                Once cached in Chrome, Stage 1 runs completely locally with zero network bytes leaving your machine.
              </p>
            </div>
          </div>

          {!isDownloading && (
            <button
              type="button"
              onClick={onPrepareNano}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-amber-300"
            >
              <Download className="h-3.5 w-3.5" />
              Prepare Nano 4 Now
            </button>
          )}
        </div>

        {isDownloading && (
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-900/80">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-300"
              style={{ width: `${Math.max(6, pct)}%` }}
            />
          </div>
        )}
      </div>
    );
  }

  // Unavailable in current browser
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/85 px-4 py-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 rounded-lg bg-slate-800 p-1.5 text-amber-400">
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div>
            <p className="font-medium text-slate-100">
              {policy === "STRICT_LOCAL"
                ? "Gemini Nano 4 not detected in this browser — Strict Local mode will block Stage 1"
                : "Compatibility Hybrid Mode active (PREFER_ON_DEVICE → gemini-4-hydrogen)"}
            </p>
            <p className="mt-0.5 text-xs text-slate-400">
              {policy === "STRICT_LOCAL"
                ? "Switch to Compatibility Hybrid to test immediately, or enable Chrome v139+ Prompt API flags for 100% on-device execution."
                : "Deterministic regex guard + Taint Guard remain active locally. Enable Chrome v139+ flags to shift Stage 1 onto Gemini Nano 4."}
            </p>
            {nanoStatus.error && (
              <p className="mt-1 font-mono text-[11px] text-rose-400">{nanoStatus.error}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {policy === "STRICT_LOCAL" && (
            <button
              type="button"
              onClick={onSwitchToCompatibility}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-400"
            >
              <Cloud className="h-3.5 w-3.5" />
              Switch to Compatibility Mode
            </button>
          )}
          <button
            type="button"
            onClick={onRefreshNano}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Re-check
          </button>
          <button
            type="button"
            onClick={() => setShowFlags((prev) => !prev)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-400 transition hover:border-slate-700 hover:text-slate-200"
          >
            <span>Chrome Flags</span>
            {showFlags ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {showFlags && (
        <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950/90 p-3 font-mono text-xs text-slate-300">
          <p className="mb-2 font-sans text-xs font-medium text-slate-200">
            Enable on-device Gemini Nano 4 in Chrome Desktop (v139+):
          </p>
          <ol className="list-decimal space-y-1 pl-4 text-[11px] text-slate-400">
            <li>
              Set <span className="text-emerald-400">chrome://flags/#optimization-guide-on-device-model</span> →{" "}
              <span className="text-slate-200">Enabled BypassPerfRequirement</span>
            </li>
            <li>
              Set <span className="text-emerald-400">chrome://flags/#prompt-api-for-gemini-nano</span> →{" "}
              <span className="text-slate-200">Enabled</span>
            </li>
            <li>
              Optional (image OCR):{" "}
              <span className="text-emerald-400">chrome://flags/#prompt-api-for-gemini-nano-multimodal-input</span> →{" "}
              <span className="text-slate-200">Enabled</span>
            </li>
            <li>Restart Chrome, then click Re-check above.</li>
          </ol>
        </div>
      )}
    </div>
  );
}
