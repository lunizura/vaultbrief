import type { NanoAvailability, NanoStatusState } from "../types/vault";

function normalizeAvailability(raw: string | undefined): NanoAvailability {
  switch (raw) {
    case "available":
    case "readily":
      return "available";
    case "downloadable":
    case "after-download":
      return "downloadable";
    case "downloading":
      return "downloading";
    default:
      return "unavailable";
  }
}

/**
 * Safely checks Chrome Prompt API (Gemini Nano 4) availability without crashing
 * in Firefox, Safari, or older Chrome builds (Rule 8).
 */
export async function checkNanoStatus(): Promise<NanoStatusState> {
  if (typeof LanguageModel === "undefined") {
    return {
      availability: "unavailable",
      multimodalAvailable: false,
      downloadProgress: null,
      error: null,
    };
  }

  try {
    const textRaw = await LanguageModel.availability({
      expectedInputs: [{ type: "text", languages: ["en"] }],
      expectedOutputs: [{ type: "text", languages: ["en"] }],
    });
    const availability = normalizeAvailability(textRaw);

    let multimodalAvailable = false;
    try {
      const mmRaw = await LanguageModel.availability({
        expectedInputs: [{ type: "text", languages: ["en"] }, { type: "image" }],
        expectedOutputs: [{ type: "text", languages: ["en"] }],
      });
      const mmNorm = normalizeAvailability(mmRaw);
      multimodalAvailable = mmNorm === "available" || mmNorm === "downloadable" || mmNorm === "downloading";
    } catch {
      multimodalAvailable = false;
    }

    return {
      availability,
      multimodalAvailable,
      downloadProgress: availability === "available" ? 100 : null,
      error: null,
    };
  } catch (err) {
    return {
      availability: "unavailable",
      multimodalAvailable: false,
      downloadProgress: null,
      error: err instanceof Error ? err.message : "Failed to query Chrome LanguageModel API",
    };
  }
}

/**
 * Triggers Chrome Gemini Nano 4 download/preparation with live % progress reporting.
 * Must be invoked from a user gesture (button click).
 */
export async function prepareNanoModel(
  onProgress: (percent: number) => void
): Promise<NanoStatusState> {
  if (typeof LanguageModel === "undefined") {
    return {
      availability: "unavailable",
      multimodalAvailable: false,
      downloadProgress: null,
      error: "Chrome Prompt API (LanguageModel) is not exposed in this browser.",
    };
  }

  try {
    const session = await LanguageModel.create({
      expectedInputs: [{ type: "text", languages: ["en"] }],
      expectedOutputs: [{ type: "text", languages: ["en"] }],
      monitor(monitor) {
        monitor.addEventListener("downloadprogress", (event) => {
          const ratio =
            typeof event.total === "number" && event.total > 0
              ? event.loaded / event.total
              : event.loaded <= 1
                ? event.loaded
                : event.loaded / 100;
          const pct = Math.max(0, Math.min(100, Math.round(ratio * 100)));
          onProgress(pct);
        });
      },
    });
    session.destroy?.();
    onProgress(100);
    return await checkNanoStatus();
  } catch (err) {
    return {
      availability: "unavailable",
      multimodalAvailable: false,
      downloadProgress: null,
      error:
        err instanceof Error
          ? err.message
          : "Could not download Gemini Nano 4. Ensure Chrome v139+ flags are enabled.",
    };
  }
}
