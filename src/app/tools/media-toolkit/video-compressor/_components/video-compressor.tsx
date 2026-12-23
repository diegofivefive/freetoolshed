"use client";

import { useId, useState } from "react";
import { Field, Notice } from "@/components/shared/workspace";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Choice, Toggle } from "../../_components/controls";
import { BatchTool } from "../../_components/batch-tool";
import type { QueueItem } from "../../_components/use-media";
import { formatBytes } from "@/lib/download";
import { QUALITY_PRESETS, SIZE_PRESETS, SPEEDS, estimateQualityBytes, planTargetSize, type SourceVideo, type Speed } from "@/lib/media-toolkit/compress";
import { ACCEPT_VIDEO } from "@/lib/media-toolkit/formats";
import { compressVideo, type CompressOptions } from "@/lib/media-toolkit/jobs";
import { HEIGHT_ITEMS, type Quality } from "@/lib/media-toolkit/video";
import { GUIDE } from "./content";

export function VideoCompressor() {
  const [options, setOptions] = useState<CompressOptions>({
    mode: "size", targetMb: 10, quality: "balanced", maxHeight: 0, speed: "normal", removeAudio: false,
  });
  const [size, setSize] = useState("10");
  const sizeId = useId();
  const set = (change: Partial<CompressOptions>) => setOptions((prev) => ({ ...prev, ...change }));
  const chooseSize = (text: string) => {
    setSize(text);
    const mb = Number(text);
    set({ targetMb: Number.isFinite(mb) && mb > 0 ? mb : 0 });
  };
  const bySize = options.mode === "size";
  const badSize = bySize && options.targetMb <= 0;

  const source = ({ info }: QueueItem): SourceVideo | null =>
    info?.duration && info.width && info.height
      ? { duration: info.duration, width: info.width, height: info.height, fps: 30, hasAudio: !options.removeAudio }
      : null;

  const estimate = (item: QueueItem) => {
    const video = source(item);
    if (!video || badSize) return null;
    if (bySize) {
      const plan = planTargetSize(video, options.targetMb * 1_000_000, options.maxHeight);
      return plan && `up to ${options.targetMb} MB${plan.height ? ` at ${plan.height}p` : ""}`;
    }
    const { low, high } = estimateQualityBytes(video, options.quality, options.maxHeight, item.file.size);
    return `roughly ${formatBytes(low)} to ${formatBytes(high)}`;
  };

  const caution = (item: QueueItem) => {
    if (!bySize || badSize) return null;
    if (item.file.size <= options.targetMb * 1_000_000) return `This file is already under ${options.targetMb} MB.`;
    const video = source(item);
    if (!video) return null;
    const plan = planTargetSize(video, options.targetMb * 1_000_000, options.maxHeight);
    if (!plan) return `This video is too long to fit in ${options.targetMb} MB. Trim it first, or allow a larger file.`;
    return plan.rough ? "The target is tight for this length, so expect a rough picture." : null;
  };

  return (
    <BatchTool
      kind="video"
      compare
      accept={ACCEPT_VIDEO}
      title="Drop videos here, or click to choose"
      hint="MP4, MOV, WebM, MKV, AVI and more. Results are MP4."
      verb="Compress"
      verbing="Compressing"
      zipName="compressed-videos.zip"
      settingsKey={JSON.stringify(options)}
      process={(item, job) => compressVideo(item.file, options, job, item.info?.duration)}
      estimate={estimate}
      caution={caution}
      blocked={badSize ? "Enter a target size above 0 MB." : null}
      guide={GUIDE}
      settings={
        <>
          <Field label="Compress to">
            <Segmented
              label="Compress to"
              className="flex"
              value={options.mode}
              onValueChange={(mode) => set({ mode })}
              options={[
                { value: "size", label: "A file size" },
                { value: "quality", label: "A quality" },
              ]}
            />
          </Field>
          {bySize ? (
            <Field label="Target size per file" htmlFor={sizeId} hint={SIZE_PRESETS.find((p) => p.mb === options.targetMb)?.hint || "The result lands just under this."}>
              <div className="flex items-center gap-2">
                <Input id={sizeId} type="number" inputMode="decimal" min={1} step="any" value={size} aria-invalid={badSize} onChange={(e) => chooseSize(e.target.value)} />
                <span className="text-sm">MB</span>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {SIZE_PRESETS.map((preset) => (
                  <Button key={preset.mb} type="button" size="sm" variant="outline" aria-pressed={options.targetMb === preset.mb} className="aria-pressed:border-brand aria-pressed:bg-brand/10" onClick={() => chooseSize(String(preset.mb))}>
                    {preset.label}
                  </Button>
                ))}
              </div>
            </Field>
          ) : (
            <Field label="Quality" hint={`${QUALITY_PRESETS[options.quality].hint}.`}>
              <Segmented
                label="Quality"
                className="flex"
                value={options.quality}
                onValueChange={(quality) => set({ quality })}
                options={(Object.keys(QUALITY_PRESETS) as Quality[]).map((value) => ({ value, label: QUALITY_PRESETS[value].label }))}
              />
            </Field>
          )}
          <Choice
            label="Resolution limit"
            value={String(options.maxHeight)}
            onChange={(value) => set({ maxHeight: Number(value) })}
            items={bySize ? HEIGHT_ITEMS.map((item) => (item.value === "0" ? { ...item, label: "Automatic" } : item)) : HEIGHT_ITEMS}
            hint={bySize ? "Automatic lowers the resolution only when the target needs it." : undefined}
          />
          <Field label="Speed" hint="Thorough takes several times longer and looks a little better at the same size.">
            <Segmented
              label="Speed"
              className="flex"
              value={options.speed}
              onValueChange={(speed) => set({ speed })}
              options={(Object.keys(SPEEDS) as Speed[]).map((value) => ({ value, label: SPEEDS[value].label }))}
            />
          </Field>
          <Toggle label="Remove sound" checked={options.removeAudio} onChange={(removeAudio) => set({ removeAudio })} />
          <Notice>Browser encoding is slower than a desktop app. A short phone clip takes minutes, and a long one can take much longer.</Notice>
        </>
      }
    />
  );
}
