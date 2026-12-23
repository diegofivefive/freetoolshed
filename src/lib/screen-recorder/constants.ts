import type { QualityPreset, QualityPresetId, RecorderPrefs, WebcamSize } from "./types";

export const QUALITY_PRESETS: Record<QualityPresetId, QualityPreset> = {
  "720p": { id: "720p", label: "720p", width: 1280, height: 720, frameRate: 30, videoBitsPerSecond: 2_500_000 },
  "1080p": { id: "1080p", label: "1080p", width: 1920, height: 1080, frameRate: 30, videoBitsPerSecond: 5_000_000 },
  "1440p": { id: "1440p", label: "1440p", width: 2560, height: 1440, frameRate: 30, videoBitsPerSecond: 10_000_000 },
};

export const QUALITY_ORDER: QualityPresetId[] = ["720p", "1080p", "1440p"];
export const AUDIO_BITS_PER_SECOND = 128_000;

/** Bubble size as a share of the picture height. */
export const WEBCAM_SIZE_RATIO: Record<WebcamSize, number> = { sm: 0.15, md: 0.21, lg: 0.29 };

/** The recording is held in memory, so it ends on its own after two hours. */
export const MAX_RECORDING_MS = 2 * 60 * 60 * 1000;
export const COUNTDOWN_SECONDS = 3;

export const DEFAULT_PREFS: RecorderPrefs = {
  quality: "1080p",
  audioSources: { system: false, mic: true },
  webcam: { enabled: false, position: "bottom-right", size: "md", shape: "circle" },
  exportFormat: "webm",
  container: "mp4",
  countdown: true,
};

export const MIME_TYPES = {
  webm: [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
  ],
  mp4: [
    "video/mp4;codecs=avc1.640033,mp4a.40.2",
    "video/mp4;codecs=avc1.640028,mp4a.40.2",
    "video/mp4;codecs=avc1.42E01F,mp4a.40.2",
  ],
} as const;
