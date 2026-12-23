/** What the browser can tell about a file without the media engine. */
export interface NativeInfo {
  kind: "video" | "audio" | "image" | "unknown";
  /** Whether the browser can play or show it. */
  playable: boolean;
  duration?: number;
  width?: number;
  height?: number;
}

const UNKNOWN: NativeInfo = { kind: "unknown", playable: false };

async function readImage(file: File): Promise<NativeInfo> {
  try {
    const bitmap = await createImageBitmap(file);
    const info: NativeInfo = { kind: "image", playable: true, width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return info;
  } catch {
    return { kind: "image", playable: false };
  }
}

export function readMediaInfo(file: File): Promise<NativeInfo> {
  if (file.type.startsWith("image/")) return readImage(file);
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    // A video element plays audio files too, and tells us if there is a picture.
    const media = document.createElement("video");
    media.preload = "metadata";
    media.muted = true;
    const finish = (info: NativeInfo) => {
      clearTimeout(timer);
      media.onloadedmetadata = media.onerror = media.ondurationchange = null;
      media.removeAttribute("src");
      media.load();
      URL.revokeObjectURL(url);
      resolve(info);
    };
    const describe = (): NativeInfo => ({
      kind: media.videoWidth > 0 ? "video" : "audio",
      // A video type without a picture means the browser lacks the codec.
      playable: media.videoWidth > 0 || !file.type.startsWith("video/"),
      duration: Number.isFinite(media.duration) ? media.duration : undefined,
      width: media.videoWidth || undefined,
      height: media.videoHeight || undefined,
    });
    const timer = setTimeout(() => finish(media.readyState > 0 ? describe() : UNKNOWN), 8000);
    media.onerror = () => finish(UNKNOWN);
    media.onloadedmetadata = () => {
      if (Number.isFinite(media.duration)) return finish(describe());
      // Browser recordings don't store their length. Jumping to the end makes the browser work it out.
      media.ondurationchange = () => Number.isFinite(media.duration) && finish(describe());
      media.currentTime = 1e101;
    };
    media.src = url;
  });
}
