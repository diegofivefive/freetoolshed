import { WEBCAM_SIZE_RATIO } from "./constants";
import { startFrameClock } from "./frame-clock";
import type { WebcamConfig, WebcamShape } from "./types";

export interface CompositorOptions {
  screenTrack: MediaStreamTrack;
  webcamTrack: MediaStreamTrack | null;
  /** Read on every frame, so the bubble can move while recording. */
  getConfig: () => WebcamConfig;
  /** The picture is scaled down to fit in this box, never up. */
  maxWidth: number;
  maxHeight: number;
  frameRate: number;
}

export interface Compositor {
  /** Video-only stream captured from the canvas. */
  stream: MediaStream;
  stop: () => void;
}

/** Fit inside the box without enlarging, with the even dimensions H.264 needs. */
export function fitEven(width: number, height: number, maxWidth: number, maxHeight: number) {
  const scale = Math.min(1, maxWidth / width, maxHeight / height);
  const even = (n: number) => Math.max(2, Math.floor((n * scale) / 2 + 0.001) * 2);
  return { width: even(width), height: even(height) };
}

async function playTrack(track: MediaStreamTrack): Promise<HTMLVideoElement> {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.srcObject = new MediaStream([track]);
  await video.play().catch(() => undefined);
  return video;
}

/** ~24 px at 1080p — scales proportionally at other resolutions. */
const EDGE_INSET_RATIO = 0.022;

interface WebcamRect {
  x: number;
  y: number;
  size: number;
}

function computeWebcamRect(
  canvasW: number,
  canvasH: number,
  config: WebcamConfig,
): WebcamRect {
  const size = Math.round(canvasH * WEBCAM_SIZE_RATIO[config.size]);
  const inset = Math.round(Math.min(canvasW, canvasH) * EDGE_INSET_RATIO);
  let x = 0;
  let y = 0;
  switch (config.position) {
    case "top-left":
      x = inset;
      y = inset;
      break;
    case "top-right":
      x = canvasW - size - inset;
      y = inset;
      break;
    case "bottom-left":
      x = inset;
      y = canvasH - size - inset;
      break;
    case "bottom-right":
      x = canvasW - size - inset;
      y = canvasH - size - inset;
      break;
  }
  return { x, y, size };
}

function tracePath(
  ctx: CanvasRenderingContext2D,
  rect: WebcamRect,
  shape: WebcamShape,
) {
  const { x, y, size } = rect;
  ctx.beginPath();
  if (shape === "circle") {
    ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
    return;
  }
  const radius = size * 0.08;
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + size - radius, y);
  ctx.arcTo(x + size, y, x + size, y + radius, radius);
  ctx.lineTo(x + size, y + size - radius);
  ctx.arcTo(x + size, y + size, x + size - radius, y + size, radius);
  ctx.lineTo(x + radius, y + size);
  ctx.arcTo(x, y + size, x, y + size - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

function drawWebcamBubble(
  ctx: CanvasRenderingContext2D,
  webcamVideo: HTMLVideoElement,
  rect: WebcamRect,
  shape: WebcamShape,
) {
  const vw = webcamVideo.videoWidth;
  const vh = webcamVideo.videoHeight;
  if (vw <= 0 || vh <= 0) return;

  // Clip to the bubble path, then draw a center-cropped square from the video
  // so circles and squares both fill their box without stretching.
  ctx.save();
  tracePath(ctx, rect, shape);
  ctx.clip();

  const side = Math.min(vw, vh);
  const sx = (vw - side) / 2;
  const sy = (vh - side) / 2;
  ctx.drawImage(webcamVideo, sx, sy, side, side, rect.x, rect.y, rect.size, rect.size);
  ctx.restore();

  // Soft white border so the bubble reads against any background.
  ctx.save();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
  ctx.lineWidth = Math.max(2, rect.size * 0.015);
  tracePath(ctx, rect, shape);
  ctx.stroke();
  ctx.restore();
}

interface ScreenDrawRect {
  dx: number;
  dy: number;
  dw: number;
  dh: number;
}

function computeScreenRect(
  canvasW: number,
  canvasH: number,
  videoW: number,
  videoH: number,
): ScreenDrawRect {
  if (videoW <= 0 || videoH <= 0) {
    return { dx: 0, dy: 0, dw: canvasW, dh: canvasH };
  }
  const canvasAspect = canvasW / canvasH;
  const videoAspect = videoW / videoH;
  if (videoAspect > canvasAspect) {
    // Video wider than canvas — fit width, letterbox top/bottom.
    const dh = canvasW / videoAspect;
    return { dx: 0, dy: (canvasH - dh) / 2, dw: canvasW, dh };
  }
  // Video taller — fit height, pillarbox sides.
  const dw = canvasH * videoAspect;
  return { dx: (canvasW - dw) / 2, dy: 0, dw, dh: canvasH };
}

/**
 * Draws the shared screen plus the webcam bubble onto a canvas and returns the
 * canvas as a stream. Drawing is timed by a worker, so it carries on while the
 * tab is hidden.
 */
export async function createCompositor({
  screenTrack,
  webcamTrack,
  getConfig,
  maxWidth,
  maxHeight,
  frameRate,
}: CompositorOptions): Promise<Compositor> {
  const screenVideo = await playTrack(screenTrack);
  const webcamVideo = webcamTrack ? await playTrack(webcamTrack) : null;

  const settings = screenTrack.getSettings();
  const canvas = document.createElement("canvas");
  const size = fitEven(
    screenVideo.videoWidth || settings.width || maxWidth,
    screenVideo.videoHeight || settings.height || maxHeight,
    maxWidth,
    maxHeight,
  );
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("This browser can't draw the webcam bubble. Turn the webcam off and try again.");

  const draw = () => {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (screenVideo.readyState >= 2 && screenVideo.videoWidth > 0) {
      const r = computeScreenRect(canvas.width, canvas.height, screenVideo.videoWidth, screenVideo.videoHeight);
      ctx.drawImage(screenVideo, r.dx, r.dy, r.dw, r.dh);
    }
    const config = getConfig();
    if (config.enabled && webcamVideo && webcamVideo.readyState >= 2) {
      drawWebcamBubble(ctx, webcamVideo, computeWebcamRect(canvas.width, canvas.height, config), config.shape);
    }
  };

  draw();
  const stream = canvas.captureStream(frameRate);
  const clock = startFrameClock(frameRate, draw);

  return {
    stream,
    stop: () => {
      clock.stop();
      stream.getTracks().forEach((track) => track.stop());
      screenVideo.srcObject = null;
      if (webcamVideo) webcamVideo.srcObject = null;
    },
  };
}
