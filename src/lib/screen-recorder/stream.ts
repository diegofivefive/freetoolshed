import { MIME_TYPES } from "./constants";
import type { QualityPreset, RecordingContainer } from "./types";

/**
 * Classes of errors we surface to the UI. The `kind` lets callers branch on
 * recoverability without string-matching messages.
 */
export type StreamErrorKind =
  | "permission"
  | "not-found"
  | "busy"
  | "aborted"
  | "unsupported"
  | "unknown";

export class StreamError extends Error {
  kind: StreamErrorKind;
  constructor(message: string, kind: StreamErrorKind) {
    super(message);
    this.name = "StreamError";
    this.kind = kind;
  }
}

type MediaContext = "display" | "microphone" | "camera";

function mapDomException(err: DOMException, context: MediaContext): StreamError {
  const isDisplay = context === "display";
  switch (err.name) {
    case "NotAllowedError":
      return new StreamError(
        isDisplay
          ? "No screen was shared. Choose a tab, window or screen in the browser's window, then press Share. On a Mac, the browser also needs Screen Recording permission in System Settings."
          : `The ${context} is blocked. Allow it for this site in the address bar, or switch the ${context} off.`,
        "permission",
      );
    case "AbortError":
      return new StreamError(isDisplay ? "Sharing was canceled." : `The ${context} request was canceled.`, "aborted");
    case "NotFoundError":
      return new StreamError(
        isDisplay ? "There was nothing to share." : `No ${context} was found. Plug one in, or switch the ${context} off.`,
        "not-found",
      );
    case "NotReadableError":
      return new StreamError(
        isDisplay
          ? "The system wouldn't let the browser capture that. Choose another window or screen."
          : `The ${context} is in use by another app. Close that app, or switch the ${context} off.`,
        "busy",
      );
    case "OverconstrainedError":
      return new StreamError(`That ${isDisplay ? "source" : context} isn't available any more. Choose another one.`, "unsupported");
    default:
      return new StreamError(err.message || "Couldn't open the device.", "unknown");
  }
}

function toStreamError(err: unknown, context: MediaContext): StreamError {
  if (err instanceof StreamError) return err;
  if (err instanceof DOMException) return mapDomException(err, context);
  if (err instanceof Error)
    return new StreamError(err.message, "unknown");
  return new StreamError("Couldn't access the media device.", "unknown");
}

export function canRecordScreen(): boolean {
  return (
    typeof MediaRecorder !== "undefined" &&
    typeof navigator.mediaDevices?.getDisplayMedia === "function" &&
    supportedContainers().length > 0
  );
}

/** Opens the browser's share window. Must run first, straight from the click. */
export async function requestDisplayStream(preset: QualityPreset, withAudio: boolean): Promise<MediaStream> {
  try {
    const constraints: DisplayMediaStreamOptions & Record<string, unknown> = {
      video: {
        frameRate: { ideal: preset.frameRate, max: preset.frameRate },
        width: { max: preset.width },
        height: { max: preset.height },
      },
      audio: withAudio,
      systemAudio: withAudio ? "include" : "exclude",
      surfaceSwitching: "include",
    };
    return await navigator.mediaDevices.getDisplayMedia(constraints);
  } catch (err) {
    throw toStreamError(err, "display");
  }
}

export async function requestMicrophone(deviceId?: string): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: {
        ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
        echoCancellation: true,
        noiseSuppression: true,
      },
    });
  } catch (err) {
    throw toStreamError(err, "microphone");
  }
}

export async function requestCamera(deviceId?: string): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: {
        ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
    });
  } catch (err) {
    throw toStreamError(err, "camera");
  }
}

export function stopStream(stream: MediaStream | null | undefined): void {
  stream?.getTracks().forEach((track) => track.stop());
}

export function isLive(stream: MediaStream | null): stream is MediaStream {
  return stream !== null && stream.getTracks().some((track) => track.readyState === "live");
}

export function pickMimeType(container: RecordingContainer): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  return MIME_TYPES[container].find((mime) => MediaRecorder.isTypeSupported(mime)) ?? null;
}

export function supportedContainers(): RecordingContainer[] {
  return (["mp4", "webm"] as const).filter((container) => pickMimeType(container) !== null);
}
