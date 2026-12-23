"use client";

import { useState } from "react";
import { Field } from "@/components/shared/workspace";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { Choice, Toggle } from "../../_components/controls";
import { BatchTool } from "../../_components/batch-tool";
import { ACCEPT_VIDEO } from "@/lib/media-toolkit/formats";
import { convertVideo } from "@/lib/media-toolkit/jobs";
import { HEIGHT_ITEMS, VIDEO_FORMATS, VIDEO_FORMAT_ITEMS, type VideoConvertOptions } from "@/lib/media-toolkit/video";
import { GUIDE } from "./content";

export function VideoConverter() {
  const [options, setOptions] = useState<VideoConvertOptions>({
    format: "mp4", quality: "balanced", maxHeight: 0, copyWhenPossible: true, gifWidth: 480, gifFps: 12,
  });
  const set = (change: Partial<VideoConvertOptions>) => setOptions((prev) => ({ ...prev, ...change }));
  const gif = options.format === "gif";

  return (
    <BatchTool
      kind="video"
      accept={`${ACCEPT_VIDEO},image/gif,.gif`}
      title="Drop videos here, or click to choose"
      hint="MP4, MOV, WebM, MKV, AVI, WMV, GIF and more"
      verb="Convert"
      verbing="Converting"
      zipName="converted-videos.zip"
      settingsKey={JSON.stringify(options)}
      process={(item, job) => convertVideo(item.file, options, job, item.info?.duration)}
      caution={(item) =>
        gif && (item.info?.duration ?? 0) > 30
          ? "Clips over 30 seconds make very large GIFs. Trim this video first, or choose MP4."
          : null
      }
      guide={GUIDE}
      settings={
        <>
          <Choice label="Convert to" value={options.format} onChange={(format) => set({ format })} items={VIDEO_FORMAT_ITEMS} hint={VIDEO_FORMATS[options.format].hint} />
          {gif ? (
            <>
              <Field label="Width" value={`${options.gifWidth} px`} hint="Height follows. Smaller videos are not enlarged.">
                <Slider aria-label="GIF width in pixels" min={160} max={960} step={20} value={options.gifWidth} onValueChange={(gifWidth) => set({ gifWidth })} />
              </Field>
              <Field label="Frames per second" value={options.gifFps} hint="More frames look smoother and make a larger file.">
                <Slider aria-label="GIF frames per second" min={5} max={25} value={options.gifFps} onValueChange={(gifFps) => set({ gifFps })} />
              </Field>
            </>
          ) : (
            <>
              <Toggle
                label="Copy when possible"
                hint="If the tracks already fit the new format, they are moved over in seconds with no quality loss."
                checked={options.copyWhenPossible}
                onChange={(copyWhenPossible) => set({ copyWhenPossible })}
              />
              <Field label="Quality" hint="Used when the video has to be re-encoded.">
                <Segmented
                  label="Quality"
                  className="flex"
                  value={options.quality}
                  onValueChange={(quality) => set({ quality })}
                  options={[
                    { value: "high", label: "High" },
                    { value: "balanced", label: "Balanced" },
                    { value: "small", label: "Small" },
                  ]}
                />
              </Field>
              <Choice label="Resolution" value={String(options.maxHeight)} onChange={(value) => set({ maxHeight: Number(value) })} items={HEIGHT_ITEMS} hint="Shrinks larger videos. Never enlarges." />
            </>
          )}
        </>
      }
    />
  );
}
