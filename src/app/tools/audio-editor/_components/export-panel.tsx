"use client";

import { useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field, Notice, ProgressBar } from "@/components/shared/workspace";
import { clipDuration, sliceClip } from "@/lib/audio/clip";
import { BITRATES, EXPORT_FORMATS, isLossless, needsConverter } from "@/lib/audio/constants";
import { encodeClip, estimateBytes } from "@/lib/audio/export";
import type { AudioPrefs, Clip, Region } from "@/lib/audio/types";
import { formatTime } from "@/lib/audio/view";
import { downloadBlob, formatBytes, stripExtension } from "@/lib/download";

const BITRATE_ITEMS = BITRATES.map((rate) => ({ value: String(rate), label: `${rate} kbps` }));

interface ExportPanelProps {
  clip: Clip;
  selection: Region | null;
  /** File name of the opened track. */
  name: string;
  prefs: AudioPrefs;
  onPrefs: (prefs: AudioPrefs) => void;
  onSaved: () => void;
}

export function ExportPanel({ clip, selection, name, prefs, onPrefs, onSaved }: ExportPanelProps) {
  const [fileName, setFileName] = useState(() => stripExtension(name));
  const [job, setJob] = useState<{ progress: number | undefined } | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => () => abortRef.current?.abort(), []);

  const format = EXPORT_FORMATS.find((item) => item.value === prefs.exportFormat) ?? EXPORT_FORMATS[0];
  const size = estimateBytes(clip, format.value, prefs.exportBitrate);

  const save = async (source: Clip, whole: boolean) => {
    const controller = new AbortController();
    abortRef.current = controller;
    setMessage(null);
    setJob({ progress: undefined });
    try {
      const blob = await encodeClip(source, {
        format: format.value,
        bitrate: prefs.exportBitrate,
        signal: controller.signal,
        onProgress: (progress) => {
          if (!controller.signal.aborted) setJob({ progress });
        },
      });
      const base = fileName.replace(/[\\/:*?"<>|]/g, "").trim() || "audio";
      const saveAs = `${base}${whole ? "" : "-selection"}.${format.value}`;
      downloadBlob(blob, saveAs);
      setMessage({ tone: "success", text: `Saved ${saveAs} (${formatBytes(blob.size)}).` });
      if (whole) onSaved();
    } catch {
      if (controller.signal.aborted) return;
      setMessage({
        tone: "error",
        text: needsConverter(format.value)
          ? "The file couldn't be made. This format needs a converter from the internet: check your connection, or choose MP3 or WAV, which don't."
          : "The file couldn't be made. Try WAV, or export a shorter selection.",
      });
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setJob(null);
      }
    }
  };

  return (
    <section aria-labelledby="export-heading" className="space-y-4">
      <h2 id="export-heading" className="text-lg font-semibold">
        Export
      </h2>
      <Field label="File name" htmlFor="audio-file-name">
        <Input id="audio-file-name" value={fileName} onChange={(event) => setFileName(event.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Format">
          <Select
            value={format.value}
            onValueChange={(value) => value && onPrefs({ ...prefs, exportFormat: value })}
            items={EXPORT_FORMATS}
          >
            <SelectTrigger aria-label="Format" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {EXPORT_FORMATS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        {!isLossless(format.value) && (
          <Field label="Quality">
            <Select
              value={String(prefs.exportBitrate)}
              onValueChange={(value) => value && onPrefs({ ...prefs, exportBitrate: Number(value) })}
              items={BITRATE_ITEMS}
            >
              <SelectTrigger aria-label="Quality" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {BITRATE_ITEMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        )}
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {format.hint} {needsConverter(format.value) && "Loads a 10 MB converter the first time."}
      </p>
      {job ? (
        <div className="space-y-3">
          <ProgressBar label={job.progress === undefined ? "Preparing" : "Encoding"} value={job.progress} />
          <Button
            variant="outline"
            className="w-full"
            onClick={() => {
              abortRef.current?.abort();
              abortRef.current = null;
              setJob(null);
            }}
          >
            Cancel
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          <Button size="lg" className="w-full" onClick={() => save(clip, true)}>
            <Download /> Download {format.label.split(" ")[0]}
          </Button>
          {selection && (
            <Button variant="outline" className="w-full" onClick={() => save(sliceClip(clip, selection), false)}>
              Download only the selection
            </Button>
          )}
          <p className="text-center text-xs text-muted-foreground tabular-nums">
            {formatTime(clipDuration(clip))}
            {size !== null && `, about ${formatBytes(size)}`}
          </p>
        </div>
      )}
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
    </section>
  );
}
