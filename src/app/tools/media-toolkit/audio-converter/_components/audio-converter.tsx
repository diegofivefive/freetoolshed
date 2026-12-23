"use client";

import { useState } from "react";
import { Choice, Toggle } from "../../_components/controls";
import { BatchTool } from "../../_components/batch-tool";
import { formatBytes } from "@/lib/download";
import {
  ACCEPT_AUDIO, AUDIO_FORMATS, AUDIO_FORMAT_ITEMS, BITRATES, estimateAudioBytes, type AudioConvertOptions,
} from "@/lib/media-toolkit/formats";
import { convertAudio } from "@/lib/media-toolkit/jobs";
import { GUIDE } from "./content";

export function AudioConverter() {
  const [options, setOptions] = useState<AudioConvertOptions>({
    format: "mp3", kbps: "192", channels: "keep", sampleRate: "keep", normalize: false,
  });
  const set = (change: Partial<AudioConvertOptions>) => setOptions((prev) => ({ ...prev, ...change }));
  const format = AUDIO_FORMATS[options.format];

  return (
    <BatchTool
      kind="audio"
      accept={ACCEPT_AUDIO}
      title="Drop audio files here, or click to choose"
      hint="MP3, M4A, WAV, FLAC, OGG, Opus, WMA, AIFF and more"
      verb="Convert"
      verbing="Converting"
      zipName="converted-audio.zip"
      settingsKey={JSON.stringify(options)}
      process={(item, job) => convertAudio(item.file, options, job, item.info?.duration)}
      estimate={(item) => {
        const bytes = estimateAudioBytes(options.format, options.kbps, item.info?.duration);
        return bytes ? `about ${formatBytes(bytes)} as ${format.label}` : null;
      }}
      guide={GUIDE}
      settings={
        <>
          <Choice label="Convert to" value={options.format} onChange={(value) => set({ format: value })} items={AUDIO_FORMAT_ITEMS} hint={`${format.hint}.`} />
          {!format.lossless && (
            <Choice label="Bitrate" value={options.kbps} onChange={(kbps) => set({ kbps })} items={BITRATES} hint="A higher bitrate than the source makes the file larger, not better." />
          )}
          <Choice
            label="Channels"
            value={options.channels}
            onChange={(channels) => set({ channels })}
            items={[
              { value: "keep", label: "Same as original" },
              { value: "mono", label: "Mono" },
              { value: "stereo", label: "Stereo" },
            ]}
          />
          {options.format !== "opus" && (
            <Choice
              label="Sample rate"
              value={options.sampleRate}
              onChange={(sampleRate) => set({ sampleRate })}
              items={[
                { value: "keep", label: "Same as original" },
                { value: "22050", label: "22.05 kHz, speech" },
                { value: "44100", label: "44.1 kHz, music" },
                { value: "48000", label: "48 kHz, video" },
              ]}
            />
          )}
          <Toggle label="Even out loudness" hint="Brings every file to −16 LUFS, a common podcast level." checked={options.normalize} onChange={(normalize) => set({ normalize })} />
        </>
      }
    />
  );
}
