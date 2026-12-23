export type QualityPresetId = "720p" | "1080p" | "1440p";

export interface QualityPreset {
  id: QualityPresetId;
  label: string;
  width: number;
  height: number;
  frameRate: number;
  videoBitsPerSecond: number;
}

export interface AudioSourceConfig {
  system: boolean;
  mic: boolean;
}

export type WebcamPosition = "top-left" | "top-right" | "bottom-left" | "bottom-right";
export type WebcamSize = "sm" | "md" | "lg";
export type WebcamShape = "circle" | "square";

export interface WebcamConfig {
  enabled: boolean;
  position: WebcamPosition;
  size: WebcamSize;
  shape: WebcamShape;
}

/** What the browser writes while recording. */
export type RecordingContainer = "webm" | "mp4";
export type ExportFormat = "webm" | "mp4" | "gif";

/** Seconds from the start of the recording. */
export interface TrimRange {
  start: number;
  end: number;
}

export interface Recording {
  blob: Blob;
  mimeType: string;
  container: RecordingContainer;
  durationMs: number;
  createdAt: Date;
}

/** Saved between visits. */
export interface RecorderPrefs {
  quality: QualityPresetId;
  audioSources: AudioSourceConfig;
  webcam: WebcamConfig;
  exportFormat: ExportFormat;
  container: RecordingContainer;
  countdown: boolean;
}
