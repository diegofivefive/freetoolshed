"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { Field, Notice } from "@/components/shared/workspace";
import { TrimTool, type TrimContext } from "../../_components/trim-tool";
import { ACCEPT_VIDEO } from "@/lib/media-toolkit/formats";
import { cutVideo, readKeyframes } from "@/lib/media-toolkit/jobs";
import { keyframeBefore } from "@/lib/media-toolkit/probe";
import { formatClock } from "@/lib/media-toolkit/time";
import { snapRange, snapSegments } from "@/lib/media-toolkit/trim";
import { GUIDE } from "./content";

type Method = "fast" | "exact";

export function VideoTrimmer() {
  const [method, setMethod] = useState<Method>("fast");

  return (
    <TrimTool
      kind="video"
      accept={ACCEPT_VIDEO}
      title="Drop a video here, or click to choose"
      hint="MP4, MOV, WebM, MKV, AVI and more"
      modes={[
        { value: "keep", label: "Keep part" },
        { value: "split", label: "Split" },
      ]}
      steps={[1 / 30, 0.1, 1]}
      showKeyframes={method === "fast"}
      analyse={(file, _info, job) => readKeyframes(file, job)}
      cut={async (file, { ranges, mode, analysis }, job) => {
        if (method === "exact") return cutVideo(file, ranges, true, job);
        const keyframes = analysis?.keyframes ?? (await readKeyframes(file, job)).keyframes;
        return cutVideo(file, mode === "split" ? snapSegments(ranges, keyframes) : [snapRange(ranges[0], keyframes)], false, job);
      }}
      settings={(context) => (
        <Field label="How to cut">
          <Segmented
            label="How to cut"
            className="flex"
            value={method}
            onValueChange={setMethod}
            options={[
              { value: "fast", label: "Fast, no quality loss" },
              { value: "exact", label: "Exact" },
            ]}
          />
          <div className="space-y-3 pt-1.5 text-sm text-muted-foreground">
            {method === "fast" ? (
              <>
                <p>
                  Copies the video as it is, in seconds. Videos store a full picture only every so often, called a keyframe, and a copied clip has to start on one. They are the yellow ticks on the timeline.
                </p>
                <FastCut context={context} onExact={() => setMethod("exact")} />
              </>
            ) : (
              <p>Starts and ends on the frames you chose. The clip is encoded again as a high-quality MP4, which can take several times its own length.</p>
            )}
          </div>
        </Field>
      )}
      guide={GUIDE}
    />
  );
}

/** Says where a copied cut will really start. */
function FastCut({ context: { analysis, ranges, mode, setRange }, onExact }: { context: TrimContext; onExact: () => void }) {
  const keyframes = analysis?.keyframes;
  if (!keyframes || ranges.length === 0) return <p>Looking for keyframes.</p>;
  if (mode === "split") {
    const total = snapSegments(ranges, keyframes).length;
    const moved = ranges.slice(1).filter((r) => r.start - keyframeBefore(keyframes, r.start) > 0.02).length;
    if (moved === 0) return null;
    return (
      <Notice>
        {moved === 1 ? "One cut moves" : `${moved} cuts move`} back to the keyframe before {moved === 1 ? "it" : "them"}.
        {total < ranges.length && ` Some share a keyframe, so you get ${total} parts.`}
      </Notice>
    );
  }
  const [range] = ranges;
  const start = keyframeBefore(keyframes, range.start);
  const early = range.start - start;
  if (early < 0.02) return <Notice tone="success">Your start point is on a keyframe, so the clip starts there.</Notice>;
  return (
    <Notice tone="warning">
      <p>
        The clip will start at {formatClock(start, 2)}, which is {early.toFixed(2)} seconds before your start point.
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => setRange({ start, end: range.end })}>
          Move start there
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onExact}>
          Use an exact cut
        </Button>
      </div>
    </Notice>
  );
}
