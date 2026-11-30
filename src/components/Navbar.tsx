import {
  Activity,
  Cloud,
  Cpu,
  Download,
  History,
  Loader2,
  Lock,
  ShieldCheck,
  Wifi,
  WifiOff,
} from "lucide-react";
import type { NanoStatusState, PrivacyPolicy } from "../types/vault";

interface NavbarProps {
  nanoStatus: NanoStatusState;
  isOnline: boolean;
  policy: PrivacyPolicy;
  onChangePolicy: (policy: PrivacyPolicy) => void;
  onPrepareNano: () => void;
  telemetryCount: number;
  historyCount: number;
  onToggleTelemetry: () => void;
  onToggleHistory: () => void;
}

export function Navbar({
  nanoStatus,
  isOnline,
  policy,
  onChangePolicy,
  onPrepareNano,
  telemetryCount,
  historyCount,
  onToggleTelemetry,
  onToggleHistory,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-slate-950/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 shadow-inner shadow-emerald-500/10">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-semibold tracking-tight text-slate-50">
                VaultBrief
              </span>
              <span className="rounded border border-slate-700/80 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-slate-400">
                Firebase AI Logic
              </span>
            </div>
            <p className="text-xs text-slate-400">Hybrid AI Privacy Studio</p>
          </div>
        </div>

        {/* Status Cluster */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Chrome Nano 4 Readiness Pill */}
          {nanoStatus.availability === "available" && (
            <div
              className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300"
              title="Chrome built-in Gemini Nano 4 is ready for local zero-network inference"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse-emerald" />
              <Cpu className="h-3.5 w-3.5" />
              <span>Gemini Nano 4 Ready</span>
            </div>
          )}

          {nanoStatus.availability === "downloadable" && (
            <button
              type="button"
              onClick={onPrepareNano}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-300 transition hover:bg-amber-500/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Prepare Nano 4 (On-Device)</span>
            </button>
          )}

          {nanoStatus.availability === "downloading" && (
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>
                Downloading Nano 4 ({nanoStatus.downloadProgress ?? 0}%)
              </span>
            </div>
          )}

          {nanoStatus.availability === "checking" && (
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Checking Nano 4…</span>
            </div>
          )}

          {nanoStatus.availability === "unavailable" && (
            <div
              className="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300"
              title="Gemini Nano 4 is not available in this browser; Compatibility Hybrid mode routes safely via Firebase AI Logic"
            >
              <Cloud className="h-3.5 w-3.5 text-indigo-400" />
              <span>Cloud Hybrid Fallback</span>
            </div>
          )}

          {/* Live Network Pill */}
          <div
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-medium transition ${
              isOnline
                ? "border-slate-800 bg-slate-900/90 text-slate-300"
                : "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
            }`}
          >
            {isOnline ? (
              <>
                <Wifi className="h-3.5 w-3.5 text-emerald-400" />
                <span>Online</span>
              </>
            ) : (
              <>
                <WifiOff className="h-3.5 w-3.5 text-emerald-400" />
                <span>Offline — Local Mode Active</span>
              </>
            )}
          </div>

          {/* Privacy Lock Segmented Switch */}
          <div
            className="inline-flex items-center rounded-full border border-slate-800 bg-slate-900/90 p-0.5 text-xs"
            role="group"
            aria-label="Privacy policy mode"
          >
            <button
              type="button"
              onClick={() => onChangePolicy("STRICT_LOCAL")}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 font-medium transition ${
                policy === "STRICT_LOCAL"
                  ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-inset ring-emerald-500/40"
                  : "text-slate-400 hover:text-slate-200"
              }`}
              title="ONLY_ON_DEVICE: Stage 1 strictly runs on Chrome Gemini Nano 4 and fails closed if unavailable"
            >
              <Lock className="h-3 w-3" />
              <span className="hidden sm:inline">Strict Local</span>
              <span className="sm:hidden">Strict</span>
            </button>
            <button
              type="button"
              onClick={() => onChangePolicy("COMPATIBILITY_HYBRID")}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 font-medium transition ${
                policy === "COMPATIBILITY_HYBRID"
                  ? "bg-indigo-500/20 text-indigo-300 ring-1 ring-inset ring-indigo-500/40"
                  : "text-slate-400 hover:text-slate-200"
              }`}
              title="PREFER_ON_DEVICE: Uses Gemini Nano 4 when available, otherwise falls back to gemini-4-hydrogen"
            >
              <Cloud className="h-3 w-3" />
              <span className="hidden sm:inline">Compatibility Hybrid</span>
              <span className="sm:hidden">Hybrid</span>
            </button>
          </div>

          {/* Drawer Triggers */}
          <div className="flex items-center gap-1.5 border-l border-slate-800 pl-2">
            <button
              type="button"
              onClick={onToggleTelemetry}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:bg-slate-800/80 hover:text-white"
              title="Open Hybrid AI Telemetry Ledger"
            >
              <Activity className="h-3.5 w-3.5 text-indigo-400" />
              <span className="hidden md:inline">Ledger</span>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                {telemetryCount}
              </span>
            </button>
            <button
              type="button"
              onClick={onToggleHistory}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:bg-slate-800/80 hover:text-white"
              title="Open Sanitized Brief History (Firestore)"
            >
              <History className="h-3.5 w-3.5 text-emerald-400" />
              <span className="hidden md:inline">History</span>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                {historyCount}
              </span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
