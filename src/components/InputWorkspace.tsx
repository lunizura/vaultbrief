import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import {
  Cpu,
  FileText,
  Image as ImageIcon,
  Loader2,
  Lock,
  Shield,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { SAMPLE_DOCUMENTS } from "../data/samples";
import type { PrivacyPolicy, SampleDocument } from "../types/vault";

interface InputWorkspaceProps {
  rawText: string;
  onChangeText: (text: string) => void;
  policy: PrivacyPolicy;
  isScanningVault: boolean;
  isExtractingImage: boolean;
  onScanVault: () => void;
  onExtractImage: (base64Data: string, mimeType: "image/png" | "image/jpeg", fileName: string) => void;
  onClearAll: () => void;
}

export function InputWorkspace({
  rawText,
  onChangeText,
  policy,
  isScanningVault,
  isExtractingImage,
  onScanVault,
  onExtractImage,
  onClearAll,
}: InputWorkspaceProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploadedPreview, setUploadedPreview] = useState<{
    name: string;
    dataUrl: string;
    mimeType: "image/png" | "image/jpeg";
    base64: string;
  } | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);

  const wordCount = rawText.trim() ? rawText.trim().split(/\s+/).length : 0;

  const handleSelectSample = (sample: SampleDocument) => {
    setUploadedPreview(null);
    setImageError(null);
    onChangeText(sample.content);
  };

  const processImageFile = (file: File) => {
    setImageError(null);
    if (file.type !== "image/png" && file.type !== "image/jpeg") {
      setImageError("Only PNG and JPEG document photos/screenshots are supported.");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setImageError("Image must be under 15 MB for inline multimodal processing.");
      return;
    }

    const mimeType = file.type as "image/png" | "image/jpeg";
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      const base64 = dataUrl.split(",")[1] ?? "";
      if (!base64) {
        setImageError("Could not read image data.");
        return;
      }
      setUploadedPreview({ name: file.name, dataUrl, mimeType, base64 });
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) processImageFile(file);
    event.target.value = "";
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
    const file = event.dataTransfer.files?.[0];
    if (file) processImageFile(file);
  };

  return (
    <section className="rounded-2xl border border-slate-800/90 bg-slate-900/80 p-5 shadow-xl shadow-black/25">
      {/* Header + Sample Pills */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-400">
              <FileText className="h-3.5 w-3.5" />
            </span>
            <h2 className="text-sm font-semibold tracking-tight text-slate-100">
              Sensitive Document Input
            </h2>
            <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-300">
              Stays Local
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Paste a contract, offer letter, or medical notice — or drop a screenshot for multimodal local OCR.
          </p>
        </div>

        {rawText.trim().length > 0 && (
          <button
            type="button"
            onClick={() => {
              setUploadedPreview(null);
              setImageError(null);
              onClearAll();
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-xs font-medium text-slate-400 transition hover:border-slate-700 hover:text-slate-200"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear
          </button>
        )}
      </div>

      {/* 3 One-Click Sample Document Pills */}
      <div className="mt-4">
        <span className="mb-2 block text-[11px] font-medium uppercase tracking-wider text-slate-500">
          Try a Realistic Sample (1-Click)
        </span>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {SAMPLE_DOCUMENTS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => handleSelectSample(sample)}
              className="group flex cursor-pointer flex-col items-start rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-left transition hover:border-emerald-500/40 hover:bg-slate-900"
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-100 group-hover:text-emerald-300">
                  {sample.label}
                </span>
                <span className="shrink-0 rounded bg-rose-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-rose-300">
                  {sample.shortTag}
                </span>
              </div>
              <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-400">
                {sample.description}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Editor + Multimodal Image Dropzone */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[1fr_280px]">
        <div className="relative flex flex-col">
          <textarea
            value={rawText}
            onChange={(e) => onChangeText(e.target.value)}
            rows={11}
            placeholder="Paste sensitive contract, job offer, NDA, or insurance letter here…"
            aria-label="Sensitive document text"
            className="w-full resize-y rounded-xl border border-slate-800 bg-slate-950/90 p-4 font-mono text-xs leading-relaxed text-slate-200 placeholder-slate-600 transition focus:border-emerald-500/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3 w-3 text-emerald-400" />
              Raw text is held strictly in local browser memory
            </span>
            <span className="font-mono">
              {wordCount} words · {rawText.length.toLocaleString()} chars
            </span>
          </div>
        </div>

        {/* Multimodal PNG/JPEG Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          className={`flex flex-col justify-between rounded-xl border border-dashed p-4 transition ${
            dragActive
              ? "border-emerald-400 bg-emerald-500/10"
              : "border-slate-700/80 bg-slate-950/60 hover:border-slate-600"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg"
            onChange={handleFileChange}
            className="hidden"
          />

          {uploadedPreview ? (
            <div className="flex flex-1 flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-medium text-slate-200">
                    {uploadedPreview.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setUploadedPreview(null)}
                    className="cursor-pointer text-[11px] text-slate-400 hover:text-rose-400"
                  >
                    Remove
                  </button>
                </div>
                <div className="mt-2 overflow-hidden rounded-lg border border-slate-800 bg-slate-900">
                  <img
                    src={uploadedPreview.dataUrl}
                    alt="Uploaded document preview"
                    className="h-36 w-full object-cover"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={isExtractingImage}
                onClick={() =>
                  onExtractImage(
                    uploadedPreview.base64,
                    uploadedPreview.mimeType,
                    uploadedPreview.name
                  )
                }
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-emerald-500/20 px-3 py-2 text-xs font-semibold text-emerald-300 ring-1 ring-inset ring-emerald-500/40 transition hover:bg-emerald-500/30 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isExtractingImage ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Extracting Text…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    Extract Text (Multimodal OCR)
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center py-4 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-400">
                <ImageIcon className="h-5 w-5" />
              </div>
              <p className="mt-3 text-xs font-semibold text-slate-200">
                Document Photo / Screenshot
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                Drop a PNG or JPEG to transcribe locally via Gemini Nano 4 multimodal input.
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-emerald-500/40 hover:text-emerald-300"
              >
                <Upload className="h-3.5 w-3.5" />
                Choose PNG / JPEG
              </button>
            </div>
          )}

          {imageError && (
            <p className="mt-2 text-[11px] text-rose-400">{imageError}</p>
          )}
        </div>
      </div>

      {/* Primary Stage 1 Action Bar */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-4">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Cpu className="h-4 w-4 text-emerald-400" />
          <span>
            Stage 1 Routing:{" "}
            <code className="rounded bg-slate-950 px-1.5 py-0.5 text-[11px] text-emerald-300">
              {policy === "STRICT_LOCAL" ? "ONLY_ON_DEVICE" : "PREFER_ON_DEVICE"}
            </code>
          </span>
        </div>

        <button
          type="button"
          disabled={!rawText.trim() || isScanningVault || isExtractingImage}
          onClick={onScanVault}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500 disabled:shadow-none"
        >
          {isScanningVault ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Scanning &amp; Redacting PII…
            </>
          ) : (
            <>
              <Shield className="h-4 w-4" />
              Stage 1: Scan &amp; Redact in Local Vault
            </>
          )}
        </button>
      </div>
    </section>
  );
}
