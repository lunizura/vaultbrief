import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Cloud,
  Download,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { CloudBriefView } from "./components/CloudBriefView";
import { HistorySidebar } from "./components/HistorySidebar";
import { InputWorkspace } from "./components/InputWorkspace";
import { NanoBanner } from "./components/NanoBanner";
import { Navbar } from "./components/Navbar";
import { PipelineStepper } from "./components/PipelineStepper";
import { TelemetryDrawer } from "./components/TelemetryDrawer";
import { VaultRedactionView } from "./components/VaultRedactionView";
import {
  extractTextFromDocumentImage,
  runCloudStrategyBrief,
  runVaultScan,
  TaintGuardError,
} from "./lib/ai";
import { isFirebaseConfigured } from "./lib/firebase";
import {
  deleteSanitizedBrief,
  loadSanitizedBriefs,
  saveSanitizedBrief,
} from "./lib/history";
import { checkNanoStatus, prepareNanoModel } from "./lib/nanoStatus";
import type {
  NanoStatusState,
  PrivacyPolicy,
  SavedBriefRecord,
  StrategyBriefResult,
  TelemetryEvent,
  VaultScanResult,
} from "./types/vault";

export default function App() {
  const [nanoStatus, setNanoStatus] = useState<NanoStatusState>({
    availability: "checking",
    multimodalAvailable: false,
    downloadProgress: null,
    error: null,
  });
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [policy, setPolicy] = useState<PrivacyPolicy>("STRICT_LOCAL");

  // Workspace & Pipeline State
  const [rawText, setRawText] = useState<string>("");
  const [isExtractingImage, setIsExtractingImage] = useState(false);
  const [isScanningVault, setIsScanningVault] = useState(false);
  const [isAnalyzingCloud, setIsAnalyzingCloud] = useState(false);

  const [vaultScan, setVaultScan] = useState<VaultScanResult | null>(null);
  const [strategyBrief, setStrategyBrief] = useState<StrategyBriefResult | null>(null);
  const [isRehydrated, setIsRehydrated] = useState(false);
  const [savedToFirestore, setSavedToFirestore] = useState(false);

  // Actionable error banner state
  const [actionError, setActionError] = useState<{
    message: string;
    canSwitchToCompatibility?: boolean;
    canPrepareNano?: boolean;
    retryStage?: "vault" | "cloud";
  } | null>(null);

  // Telemetry & History drawers
  const [telemetryEvents, setTelemetryEvents] = useState<TelemetryEvent[]>([]);
  const [telemetryOpen, setTelemetryOpen] = useState(false);
  const [focusedTelemetryId, setFocusedTelemetryId] = useState<string | null>(null);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyRecords, setHistoryRecords] = useState<SavedBriefRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const vaultSectionRef = useRef<HTMLDivElement | null>(null);
  const briefSectionRef = useRef<HTMLDivElement | null>(null);

  const refreshNano = useCallback(async () => {
    setNanoStatus((prev) => ({ ...prev, availability: "checking", error: null }));
    const status = await checkNanoStatus();
    setNanoStatus(status);
  }, []);

  const refreshHistory = useCallback(async () => {
    if (!isFirebaseConfigured || !navigator.onLine) return;
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const items = await loadSanitizedBriefs();
      setHistoryRecords(items);
    } catch (err) {
      setHistoryError(
        err instanceof Error ? err.message : "Could not load Firestore brief history."
      );
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshNano();
    void refreshHistory();

    const handleOnline = () => {
      setIsOnline(true);
      void refreshHistory();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [refreshNano, refreshHistory]);

  const handlePrepareNano = useCallback(async () => {
    setActionError(null);
    setNanoStatus((prev) => ({
      ...prev,
      availability: "downloading",
      downloadProgress: 0,
      error: null,
    }));
    const updated = await prepareNanoModel((pct) => {
      setNanoStatus((prev) => ({
        ...prev,
        availability: "downloading",
        downloadProgress: pct,
      }));
    });
    setNanoStatus(updated);
  }, []);

  const appendTelemetry = useCallback((evt: TelemetryEvent) => {
    setTelemetryEvents((prev) => [evt, ...prev]);
  }, []);

  const handleExtractImage = async (
    base64Data: string,
    mimeType: "image/png" | "image/jpeg",
    fileName: string
  ) => {
    setActionError(null);
    setIsExtractingImage(true);
    try {
      const { extractedText, telemetry } = await extractTextFromDocumentImage(
        base64Data,
        mimeType,
        policy
      );
      appendTelemetry(telemetry);
      if (!extractedText) {
        setActionError({
          message: `No readable text was detected in "${fileName}". Try a sharper PNG/JPEG screenshot.`,
        });
      } else {
        setRawText(extractedText);
        setVaultScan(null);
        setStrategyBrief(null);
        setIsRehydrated(false);
        setSavedToFirestore(false);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to extract text from document image.";
      setActionError({
        message: msg,
        canSwitchToCompatibility: policy === "STRICT_LOCAL",
        canPrepareNano: nanoStatus.availability === "downloadable",
      });
    } finally {
      setIsExtractingImage(false);
    }
  };

  const executeVaultScan = async (overridePolicy?: PrivacyPolicy) => {
    const activePolicy = overridePolicy ?? policy;
    if (!rawText.trim()) return;

    setActionError(null);
    setIsScanningVault(true);
    setStrategyBrief(null);
    setIsRehydrated(false);
    setSavedToFirestore(false);

    try {
      const { scan, telemetry } = await runVaultScan(rawText, activePolicy);
      setVaultScan(scan);
      appendTelemetry(telemetry);
      setTimeout(() => {
        vaultSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Stage 1 local privacy scan failed. Check Gemini Nano 4 status or Firebase config.";
      setActionError({
        message: msg,
        canSwitchToCompatibility: activePolicy === "STRICT_LOCAL",
        canPrepareNano: nanoStatus.availability === "downloadable",
        retryStage: "vault",
      });
    } finally {
      setIsScanningVault(false);
    }
  };

  const executeCloudStrategy = async () => {
    if (!vaultScan) return;

    setActionError(null);
    setIsAnalyzingCloud(true);
    setSavedToFirestore(false);

    try {
      const { brief, telemetry } = await runCloudStrategyBrief(vaultScan);
      setStrategyBrief(brief);
      appendTelemetry(telemetry);

      // Persist ONLY sanitized metadata & brief to Firestore when online
      if (isFirebaseConfigured && navigator.onLine) {
        try {
          const saved = await saveSanitizedBrief(vaultScan, brief);
          if (saved) {
            setSavedToFirestore(true);
            setHistoryRecords((prev) => [saved, ...prev.filter((r) => r.id !== saved.id)]);
          }
        } catch (saveErr) {
          console.warn("[VaultBrief] Firestore archive skipped:", saveErr);
        }
      }

      setTimeout(() => {
        briefSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    } catch (err) {
      if (err instanceof TaintGuardError) {
        setActionError({
          message: err.message,
        });
      } else {
        setActionError({
          message:
            err instanceof Error
              ? err.message
              : "Stage 2 strategic analysis failed. Verify Firebase AI Logic is enabled or retry.",
          retryStage: "cloud",
        });
      }
    } finally {
      setIsAnalyzingCloud(false);
    }
  };

  const handleClearAll = () => {
    setRawText("");
    setVaultScan(null);
    setStrategyBrief(null);
    setIsRehydrated(false);
    setSavedToFirestore(false);
    setActionError(null);
  };

  const handleInspectLatestCloudPayload = () => {
    const cloudEvt = telemetryEvents.find((e) => e.stage === "CLOUD_STRATEGY");
    setFocusedTelemetryId(cloudEvt?.id ?? telemetryEvents[0]?.id ?? null);
    setTelemetryOpen(true);
  };

  const handleLoadHistoryRecord = (record: SavedBriefRecord) => {
    setActionError(null);
    setRawText(record.sanitizedText);
    setVaultScan({
      extractedText: record.sanitizedText,
      sanitizedText: record.sanitizedText,
      entities: [],
      offlineQuickSummary: record.brief.executiveSummary,
      documentType: record.documentType,
      taintCheckPassed: true,
      inferenceSource: record.brief.inferenceSource,
      latencyMs: record.brief.latencyMs,
    });
    setStrategyBrief({
      ...record.brief,
      cloudPayloadSent: record.sanitizedText,
    });
    setIsRehydrated(false);
    setSavedToFirestore(true);
    setHistoryOpen(false);
    setTimeout(() => {
      briefSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  };

  const handleDeleteHistoryRecord = async (id: string) => {
    try {
      await deleteSanitizedBrief(id);
      setHistoryRecords((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setHistoryError(
        err instanceof Error ? err.message : "Failed to delete record from Firestore."
      );
    }
  };

  return (
    <div className="studio-grid-bg flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <Navbar
        nanoStatus={nanoStatus}
        isOnline={isOnline}
        policy={policy}
        onChangePolicy={(next) => {
          setPolicy(next);
          setActionError(null);
        }}
        onPrepareNano={handlePrepareNano}
        telemetryCount={telemetryEvents.length}
        historyCount={historyRecords.length}
        onToggleTelemetry={() => {
          setFocusedTelemetryId(telemetryEvents[0]?.id ?? null);
          setTelemetryOpen(true);
        }}
        onToggleHistory={() => {
          setHistoryOpen(true);
          void refreshHistory();
        }}
      />

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6">
        {/* Missing Firebase Env Warning */}
        {!isFirebaseConfigured && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            <strong>Firebase Configuration Missing:</strong> Copy{" "}
            <code className="rounded bg-rose-950 px-1.5 py-0.5">.env.example</code> to{" "}
            <code className="rounded bg-rose-950 px-1.5 py-0.5">.env.local</code> and add your
            Firebase project keys, then restart Vite.
          </div>
        )}

        {/* Nano Status & Guided Setup Banner */}
        <NanoBanner
          nanoStatus={nanoStatus}
          policy={policy}
          onPrepareNano={handlePrepareNano}
          onRefreshNano={refreshNano}
          onSwitchToCompatibility={() => {
            setPolicy("COMPATIBILITY_HYBRID");
            setActionError(null);
          }}
        />

        {/* Animated 3-Stage Hybrid Privacy Pipeline */}
        <PipelineStepper
          isScanningVault={isScanningVault}
          isAnalyzingCloud={isAnalyzingCloud}
          vaultScan={vaultScan}
          strategyBrief={strategyBrief}
          isRehydrated={isRehydrated}
        />

        {/* Actionable Error Recovery Alert */}
        {actionError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/45 bg-rose-500/10 p-4 text-sm text-rose-100"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
                <div>
                  <p className="font-semibold text-rose-200">Action Blocked or Interrupted</p>
                  <p className="mt-1 font-mono text-xs text-rose-200/90">{actionError.message}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {actionError.canPrepareNano && (
                  <button
                    type="button"
                    onClick={handlePrepareNano}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-300"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download Nano 4
                  </button>
                )}
                {actionError.canSwitchToCompatibility && (
                  <button
                    type="button"
                    onClick={() => {
                      setPolicy("COMPATIBILITY_HYBRID");
                      if (actionError.retryStage === "vault") {
                        void executeVaultScan("COMPATIBILITY_HYBRID");
                      } else {
                        setActionError(null);
                      }
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-400"
                  >
                    <Cloud className="h-3.5 w-3.5" />
                    Switch to Compatibility Mode &amp; Retry
                  </button>
                )}
                {actionError.retryStage === "cloud" && (
                  <button
                    type="button"
                    onClick={() => void executeCloudStrategy()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-100 hover:bg-rose-500/30"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry Stage 2
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Stage 0: Input Workspace */}
        <InputWorkspace
          rawText={rawText}
          onChangeText={(next) => {
            setRawText(next);
            if (vaultScan && next !== vaultScan.extractedText) {
              setVaultScan(null);
              setStrategyBrief(null);
              setIsRehydrated(false);
              setSavedToFirestore(false);
            }
          }}
          policy={policy}
          isScanningVault={isScanningVault}
          isExtractingImage={isExtractingImage}
          onScanVault={() => void executeVaultScan()}
          onExtractImage={(b64, mime, name) => void handleExtractImage(b64, mime, name)}
          onClearAll={handleClearAll}
        />

        {/* Stage 1 Output: Local Privacy Vault Redaction & Taint Guard */}
        {vaultScan && (
          <div ref={vaultSectionRef}>
            <VaultRedactionView
              vaultScan={vaultScan}
              isOnline={isOnline}
              isAnalyzingCloud={isAnalyzingCloud}
              onRunCloudStrategy={() => void executeCloudStrategy()}
            />
          </div>
        )}

        {/* Stage 2 & 3 Output: Cloud Strategy Brief & Local Re-hydration */}
        {strategyBrief && vaultScan && (
          <div ref={briefSectionRef}>
            <CloudBriefView
              brief={strategyBrief}
              documentType={vaultScan.documentType}
              entities={vaultScan.entities}
              isRehydrated={isRehydrated}
              onToggleRehydrate={() => setIsRehydrated((prev) => !prev)}
              onInspectPayload={handleInspectLatestCloudPayload}
              savedToFirestore={savedToFirestore}
            />
          </div>
        )}
      </main>

      {/* Subtle Security Footer */}
      <footer className="mt-10 border-t border-slate-800/80 bg-slate-950/70">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:px-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            <span>
              <strong className="text-slate-300">VaultBrief</strong> — Verifiable Zero-Leak Hybrid
              AI Document Review Studio
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
            <span>SDK: firebase/ai (GoogleAIBackend)</span>
            <span>·</span>
            <span>On-Device: Gemini Nano 4</span>
            <span>·</span>
            <span>Cloud: gemini-4-hydrogen</span>
            <span>·</span>
            <span>Apache-2.0</span>
          </div>
        </div>
      </footer>

      {/* Slide-over Drawers */}
      <TelemetryDrawer
        isOpen={telemetryOpen}
        events={telemetryEvents}
        focusedEventId={focusedTelemetryId}
        onClose={() => setTelemetryOpen(false)}
        onClear={() => {
          setTelemetryEvents([]);
          setFocusedTelemetryId(null);
        }}
      />

      <HistorySidebar
        isOpen={historyOpen}
        records={historyRecords}
        isLoading={historyLoading}
        error={historyError}
        onClose={() => setHistoryOpen(false)}
        onRefresh={() => void refreshHistory()}
        onSelectRecord={handleLoadHistoryRecord}
        onDeleteRecord={(id) => void handleDeleteHistoryRecord(id)}
      />
    </div>
  );
}
