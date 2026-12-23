"use client";

import { useEffect, useId, useState } from "react";
import { Field, Notice } from "@/components/shared/workspace";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Choice } from "../../_components/controls";
import { BatchTool } from "../../_components/batch-tool";
import {
  ACCEPT_IMAGE, IMAGE_FORMATS, detectImageFormats, isHeic, type ImageFormat, type ImageOptions, type ResizeMode,
} from "@/lib/media-toolkit/image-convert";
import { GUIDE } from "./content";
import { HEIC_MESSAGE, convertImage } from "./convert-image";

const RESIZE: { value: ResizeMode; label: string }[] = [
  { value: "none", label: "Keep original size" },
  { value: "longest", label: "Limit the longest side" },
  { value: "width", label: "Limit the width" },
  { value: "height", label: "Limit the height" },
  { value: "percent", label: "By percentage" },
];

export function ImageConverter() {
  const [options, setOptions] = useState<ImageOptions>({ format: "jpg", quality: 85, resize: "none", amount: 1920, background: "#ffffff" });
  const [amount, setAmount] = useState("1920");
  const [supported, setSupported] = useState<Record<ImageFormat, boolean> | null>(null);
  const amountId = useId();
  const colorId = useId();
  const set = (change: Partial<ImageOptions>) => setOptions((prev) => ({ ...prev, ...change }));

  useEffect(() => {
    let current = true;
    void detectImageFormats().then((result) => current && setSupported(result));
    return () => {
      current = false;
    };
  }, []);

  const changeAmount = (text: string) => {
    setAmount(text);
    set({ amount: Number(text) || 0 });
  };
  const changeResize = (resize: ResizeMode) => {
    // Pixels and percent need different starting numbers.
    if ((resize === "percent") !== (options.resize === "percent")) changeAmount(resize === "percent" ? "50" : "1920");
    set({ resize });
  };

  const format = IMAGE_FORMATS[options.format];
  const missing = supported && (Object.keys(IMAGE_FORMATS) as ImageFormat[]).filter((f) => !supported[f]).map((f) => IMAGE_FORMATS[f].label);
  const items = (Object.keys(IMAGE_FORMATS) as ImageFormat[])
    .filter((value) => (supported ? supported[value] : value !== "avif"))
    .map((value) => ({ value, label: IMAGE_FORMATS[value].label }));
  const badAmount = options.resize !== "none" && !(options.amount > 0);

  return (
    <BatchTool
      kind="image"
      compare
      paste
      accept={ACCEPT_IMAGE}
      title="Drop images here, or click to choose"
      hint="JPG, PNG, WebP, AVIF, GIF, BMP, SVG and TIFF"
      verb="Convert"
      verbing="Converting"
      zipName="converted-images.zip"
      settingsKey={JSON.stringify(options)}
      process={(item, job) => convertImage(item.file, options, job)}
      caution={(item) => (isHeic(item.file) && item.info && !item.info.playable ? HEIC_MESSAGE : null)}
      blocked={badAmount ? "Enter a size above 0." : null}
      guide={GUIDE}
      settings={
        <>
          <Choice label="Convert to" value={options.format} onChange={(value) => set({ format: value })} items={items} hint={format.hint} />
          {missing && missing.length > 0 && (
            <Notice>
              This browser can&apos;t save {missing.join(" or ")} files, so {missing.length > 1 ? "they are" : "it is"} not listed.
              {missing.includes("AVIF") && " It can usually still open AVIF images and convert them."}
            </Notice>
          )}
          {format.lossy && (
            <Field label="Quality" value={options.quality} hint="80 to 90 suits photos. Lower makes smaller files.">
              <Slider aria-label="Quality" min={10} max={100} value={options.quality} onValueChange={(quality) => set({ quality })} />
            </Field>
          )}
          <Choice label="Resize" value={options.resize} onChange={changeResize} items={RESIZE} hint={options.resize === "none" || options.resize === "percent" ? undefined : "Smaller images are left at their size."} />
          {options.resize !== "none" && (
            <Field label={options.resize === "percent" ? "Percent" : "Pixels"} htmlFor={amountId}>
              <Input id={amountId} type="number" min={1} value={amount} aria-invalid={badAmount} onChange={(e) => changeAmount(e.target.value)} />
            </Field>
          )}
          {options.format === "jpg" && (
            <Field label="Background" htmlFor={colorId} hint="Fills transparent areas, which JPG can't store.">
              <input
                id={colorId}
                type="color"
                value={options.background}
                onChange={(e) => set({ background: e.target.value })}
                className="h-8 w-16 cursor-pointer rounded-lg border border-input bg-transparent p-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              />
            </Field>
          )}
        </>
      }
    />
  );
}
