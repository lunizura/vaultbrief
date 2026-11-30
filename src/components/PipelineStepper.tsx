import {
  ArrowRight,
  CheckCircle2,
  Cloud,
  Cpu,
  KeyRound,
  Loader2,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { StrategyBriefResult, VaultScanResult } from "../types/vault";

interface PipelineStepperProps {
  isScanningVault: boolean;
  isAnalyzingCloud: boolean;
  vaultScan: VaultScanResult | null;
  strategyBrief: StrategyBriefResult | null;
  isRehydrated: boolean;
}

export function PipelineStepper({
  isScanningVault,
  isAnalyzingCloud,
  vaultScan,
  strategyBrief,
  isRehydrated,
}: PipelineStepperProps) {
  const stage1Done = Boolean(vaultScan);
  const taintPassed = Boolean(vaultScan?.taintCheckPassed);
  const taintFailed = Boolean(vaultScan && !vaultScan.taintCheckPassed);
  const stage2Done = Boolean(strategyBrief);

  return (
    <section
      aria-label="Hybrid AI Privacy Pipeline"
      className="rounded-2xl border border-slate-800/90 bg-slate-900/75 p-3.5 shadow-lg shadow-black/20"
    >
      <div className="grid grid-cols-1 items-center gap-2.5 lg:grid-cols-[1fr_auto_0.95fr_auto_1fr_auto_0.9fr]">
        {/* Stage 1: Local Vault */}
        <div
          className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 transition ${
            isScanningVault
              ? "border-emerald-500/60 bg-emerald-500/10"
              : stage1Done
                ? "border-emerald-500/35 bg-emerald-500/10"
                : "border-slate-800 bg-slate-950/60"
          }`}
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
            {isScanningVault ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : stage1Done ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <Cpu className="h-4 w-4" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-xs font-semibold text-slate-100">
                1. Local Vault Scan
              </span>
            </div>
            <p className="truncate font-mono text-[11px] text-emerald-300/90">
              {isScanningVault
                ? "Extracting PII locally…"
                : stage1Done
                  ? `${vaultScan!.entities.length} PII masked · ${vaultScan!.inferenceSource}`
                  : "Gemini Nano 4"}
            </p>
          </div>
        </div>

        <ArrowRight className="mx-auto hidden h-4 w-4 text-slate-600 lg:block" />

        {/* Taint Guard Gate */}
        <div
          className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 transition ${
            taintFailed
              ? "border-rose-500/50 bg-rose-500/10"
              : taintPassed
                ? "border-emerald-500/40 bg-emerald-500/10"
                : "border-slate-800 bg-slate-950/60"
          }`}
        >
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
              taintFailed
                ? "bg-rose-500/20 text-rose-400"
                : taintPassed
                  ? "bg-emerald-500/15 text-emerald-400"
                  : "bg-slate-800 text-slate-400"
            }`}
          >
            {taintFailed ? (
              <ShieldAlert className="h-4 w-4" />
            ) : (
              <ShieldCheck className="h-4 w-4" />
            )}
          </div>
          <div className="min-w-0">
            <span className="block truncate text-xs font-semibold text-slate-100">
              Taint Guard
            </span>
            <p
              className={`truncate font-mono text-[11px] ${
                taintFailed
                  ? "text-rose-400"
                  : taintPassed
                    ? "text-emerald-300"
                    : "text-slate-400"
              }`}
            >
              {taintFailed
                ? "Leak blocked!"
                : taintPassed
                  ? "0 PII bytes leaked"
                  : "Zero-leak gate"}
            </p>
          </div>
        </div>

        <ArrowRight className="mx-auto hidden h-4 w-4 text-slate-600 lg:block" />

        {/* Stage 2: Cloud Strategy */}
        <div
          className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 transition ${
            isAnalyzingCloud
              ? "border-indigo-500/60 bg-indigo-500/15"
              : stage2Done
                ? "border-indigo-500/40 bg-indigo-500/10"
                : "border-slate-800 bg-slate-950/60"
          }`}
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-400">
            {isAnalyzingCloud ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : stage2Done ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <Cloud className="h-4 w-4" />
            )}
          </div>
          <div className="min-w-0">
            <span className="block truncate text-xs font-semibold text-slate-100">
              2. Cloud Strategy
            </span>
            <p className="truncate font-mono text-[11px] text-indigo-300/90">
              {isAnalyzingCloud
                ? "Analyzing tokens…"
                : stage2Done
                  ? `Score ${strategyBrief!.riskScore}/100 · ${strategyBrief!.inferenceSource}`
                  : "gemini-4-hydrogen"}
            </p>
          </div>
        </div>

        <ArrowRight className="mx-auto hidden h-4 w-4 text-slate-600 lg:block" />

        {/* Stage 3: Local Re-hydration */}
        <div
          className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 transition ${
            stage2Done && isRehydrated
              ? "border-emerald-500/40 bg-emerald-500/10"
              : stage2Done
                ? "border-slate-700 bg-slate-900/90"
                : "border-slate-800 bg-slate-950/60"
          }`}
        >
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
              stage2Done && isRehydrated
                ? "bg-emerald-500/15 text-emerald-400"
                : "bg-slate-800 text-slate-400"
            }`}
          >
            <KeyRound className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <span className="block truncate text-xs font-semibold text-slate-100">
              3. Re-hydration
            </span>
            <p
              className={`truncate font-mono text-[11px] ${
                stage2Done && isRehydrated ? "text-emerald-300" : "text-slate-400"
              }`}
            >
              {stage2Done
                ? isRehydrated
                  ? "Restored in-browser"
                  : "Viewing tokens"
                : "100% client-side"}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
