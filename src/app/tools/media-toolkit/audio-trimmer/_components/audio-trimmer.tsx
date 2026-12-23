"use client";

import { useState } from "react";
import { Field } from "@/components/shared/workspace";
import { Slider } from "@/components/ui/slider";
import { Choice } from "../../_components/controls";
import { TrimTool } from "../../_components/trim-tool";
import { loadPeaks } from "../../_components/waveform-data";
import { ACCEPT_AUDIO, AUDIO_FORMATS, AUDIO_FORMAT_ITEMS, BITRATES } from "@/lib/media-toolkit/formats";
import { cutAudio } from "@/lib/media-toolkit/jobs";
import type { AudioTrimOptions } from "@/lib/media-toolkit/trim";
import { GUIDE } from "./content";

export function AudioTrimmer() {
  const [options, setOptions] = useState<AudioTrimOptions>({ format: "same", kbps: "192", fadeIn: 0, fadeOut: 0 });
  const set = (change: Partial<AudioTrimOptions>) => setOptions((prev) => ({ ...prev, ...change }));
  const lossy = options.format !== "same" && !AUDIO_FORMATS[options.format].lossless;
  const plain = options.format === "same" && options.fadeIn === 0 && options.fadeOut === 0;

  return (
    <TrimTool
      kind="audio"
      accept={ACCEPT_AUDIO}
      title="Drop an audio file here, or click to choose"
      hint="MP3, M4A, WAV, FLAC, OGG, Opus and more"
      modes={[
        { value: "keep", label: "Keep part" },
        { value: "remove", label: "Remove part" },
        { value: "split", label: "Split" },
      ]}
      steps={[0.01, 0.1, 1]}
      analyse={async (file, info, job) => {
        const peaks = await loadPeaks(file, info.duration, job);
        return { peaks, duration: peaks.duration };
      }}
      cut={(file, { ranges, mode }, job) => cutAudio(file, ranges, { ...options, join: mode === "remove" }, job)}
      settings={({ mode }) => (
        <>
          <Choice
            label="Save as"
            value={options.format}
            onChange={(format) => set({ format })}
            items={[{ value: "same", label: "Same as original" }, ...AUDIO_FORMAT_ITEMS]}
            hint={
              options.format !== "same"
                ? `${AUDIO_FORMATS[options.format].hint}.`
                : plain && mode !== "remove"
                  ? "MP3, M4A, OGG and Opus are cut without re-encoding, so nothing is lost. The cut lands within a few hundredths of a second."
                  : "Fades and removed parts mean the audio is encoded again, at the original bitrate."
            }
          />
          {lossy && <Choice label="Bitrate" value={options.kbps} onChange={(kbps) => set({ kbps })} items={BITRATES} />}
          <Field label="Fade in" value={options.fadeIn ? `${options.fadeIn} s` : "Off"}>
            <Slider aria-label="Fade in, seconds" min={0} max={10} step={0.5} value={options.fadeIn} onValueChange={(fadeIn) => set({ fadeIn })} />
          </Field>
          <Field label="Fade out" value={options.fadeOut ? `${options.fadeOut} s` : "Off"} hint={mode === "split" ? "Applied to every part." : undefined}>
            <Slider aria-label="Fade out, seconds" min={0} max={10} step={0.5} value={options.fadeOut} onValueChange={(fadeOut) => set({ fadeOut })} />
          </Field>
        </>
      )}
      guide={GUIDE}
    />
  );
}
