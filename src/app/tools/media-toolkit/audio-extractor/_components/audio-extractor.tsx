"use client";

import { useState } from "react";
import { Choice } from "../../_components/controls";
import { BatchTool } from "../../_components/batch-tool";
import { formatBytes } from "@/lib/download";
import { ACCEPT_VIDEO, AUDIO_FORMATS, AUDIO_FORMAT_ITEMS, BITRATES, estimateAudioBytes, type AudioFormat } from "@/lib/media-toolkit/formats";
import { extractAudio } from "@/lib/media-toolkit/jobs";
import { GUIDE } from "./content";

export function AudioExtractor() {
  const [format, setFormat] = useState<AudioFormat | "original">("mp3");
  const [kbps, setKbps] = useState("192");
  const info = format === "original" ? null : AUDIO_FORMATS[format];

  return (
    <BatchTool
      kind="video"
      accept={ACCEPT_VIDEO}
      title="Drop videos here, or click to choose"
      hint="MP4, MOV, WebM, MKV, AVI and more"
      verb="Extract from"
      verbing="Extracting"
      zipName="extracted-audio.zip"
      settingsKey={`${format}-${kbps}`}
      process={(item, job) => extractAudio(item.file, { format, kbps }, job, item.info?.duration)}
      estimate={(item) => {
        const bytes = format === "original" ? null : estimateAudioBytes(format, kbps, item.info?.duration);
        return bytes ? `about ${formatBytes(bytes)} of audio` : null;
      }}
      guide={GUIDE}
      settings={
        <>
          <Choice
            label="Save audio as"
            value={format}
            onChange={setFormat}
            items={[...AUDIO_FORMAT_ITEMS, { value: "original", label: "Original track, no re-encoding" }]}
            hint={
              info
                ? `${info.hint}.`
                : "The fastest choice, with no quality loss. The file type follows the codec: AAC becomes M4A, Opus stays Opus, and so on."
            }
          />
          {info && !info.lossless && <Choice label="Bitrate" value={kbps} onChange={setKbps} items={BITRATES} />}
        </>
      }
    />
  );
}
