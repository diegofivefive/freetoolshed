import { stripExtension } from "@/lib/download";
import type { JobOptions } from "@/lib/media-toolkit/engine";
import { MediaError } from "@/lib/media-toolkit/errors";
import { IMAGE_FORMATS, isHeic, isTiff, targetSize, type ImageOptions } from "@/lib/media-toolkit/image-convert";
import { decodeImage, type MediaOutput } from "@/lib/media-toolkit/jobs";

export const HEIC_MESSAGE =
  "This browser can't open HEIC photos. Safari can, so try this page there. Or on the iPhone, choose Settings, Camera, Formats, Most Compatible to take JPGs from now on.";

type Source = { image: CanvasImageSource; width: number; height: number; close: () => void };

/** SVGs have no pixels of their own, so they go through an image element. */
async function openSvg(file: File): Promise<Source> {
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new MediaError("This SVG could not be opened. It may contain a mistake or be missing its size.");
  }
  return {
    image,
    width: image.naturalWidth || 1024,
    height: image.naturalHeight || 1024,
    close: () => URL.revokeObjectURL(url),
  };
}

async function open(file: File, job: JobOptions): Promise<Source> {
  if (file.type === "image/svg+xml" || /\.svg$/i.test(file.name)) return openSvg(file);
  const fromBitmap = async (blob: Blob): Promise<Source> => {
    const bitmap = await createImageBitmap(blob);
    return { image: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
  };
  try {
    return await fromBitmap(file);
  } catch {
    if (isHeic(file)) throw new MediaError(HEIC_MESSAGE);
    if (isTiff(file)) return fromBitmap(await decodeImage(file, job));
    throw new MediaError("This browser can't open the image. It may be damaged, or a format the browser doesn't know.");
  }
}

export async function convertImage(file: File, options: ImageOptions, job: JobOptions): Promise<MediaOutput> {
  const format = IMAGE_FORMATS[options.format];
  const source = await open(file, job);
  const canvas = document.createElement("canvas");
  try {
    job.signal?.throwIfAborted();
    const { width, height } = targetSize(source.width, source.height, options.resize, options.amount);
    const tooLarge = new MediaError(`At ${width} × ${height} pixels this image is larger than the browser can draw. Choose a smaller size.`);
    if (width > 16384 || height > 16384) throw tooLarge;

    // Halving in steps keeps detail that one big reduction would lose.
    let image = source.image;
    let w = source.width;
    let h = source.height;
    while (w / 2 >= width && h / 2 >= height && w > 2 && h > 2 && !(image instanceof HTMLImageElement)) {
      w = Math.round(w / 2);
      h = Math.round(h / 2);
      const step = new OffscreenCanvas(w, h);
      const pen = step.getContext("2d");
      if (!pen) throw tooLarge;
      pen.imageSmoothingQuality = "high";
      pen.drawImage(image, 0, 0, w, h);
      image = step;
    }

    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw tooLarge;
    if (options.format === "jpg") {
      context.fillStyle = options.background;
      context.fillRect(0, 0, width, height);
    }
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, format.mime, format.lossy ? options.quality / 100 : undefined),
    );
    if (!blob) throw tooLarge;
    // Canvas quietly makes a PNG when it can't encode the type.
    if (blob.type !== format.mime) throw new MediaError(`This browser can't save ${format.label} files. Choose another format.`);
    return {
      name: `${stripExtension(file.name)}.${options.format}`,
      blob,
      detail: `${width} × ${height}`,
    };
  } finally {
    source.close();
    canvas.width = canvas.height = 0;
  }
}
