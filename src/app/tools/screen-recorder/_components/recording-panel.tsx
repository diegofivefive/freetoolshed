"use client";

import { useEffect, useState } from "react";
import { Circle, Mic, MicOff, Pause, Play, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { Notice, Workspace, WorkspaceBar } from "@/components/shared/workspace";
import { COUNTDOWN_SECONDS } from "@/lib/screen-recorder/constants";
import { formatDuration } from "@/lib/screen-recorder/format";
import type { RecordingSession } from "@/lib/screen-recorder/session";
import type { WebcamConfig } from "@/lib/screen-recorder/types";
import { LiveVideo } from "./live-video";
import { MicMeter } from "./mic-meter";
import { WebcamOptions } from "./webcam-options";

export type LivePhase = "countdown" | "recording" | "paused" | "finishing";

interface RecordingPanelProps {
  session: RecordingSession;
  phase: LivePhase;
  micStream: MediaStream | null;
  webcam: WebcamConfig;
  wantedSharedAudio: boolean;
  onCountdownDone: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onDiscard: () => void;
  onWebcam: (patch: Partial<WebcamConfig>) => void;
}

export function RecordingPanel({
  session,
  phase,
  micStream,
  webcam,
  wantedSharedAudio,
  onCountdownDone,
  onPause,
  onResume,
  onStop,
  onDiscard,
  onWebcam,
}: RecordingPanelProps) {
  const [elapsed, setElapsed] = useState(0);
  const [muted, setMuted] = useState(false);
  const live = phase === "recording" || phase === "paused";

  useEffect(() => {
    const id = window.setInterval(() => setElapsed(session.clock.elapsedMs()), 200);
    return () => window.clearInterval(id);
  }, [session]);

  // The timer stays visible in the tab strip while the visitor works elsewhere.
  const time = formatDuration(elapsed);
  const tabTitle = phase === "paused" ? `Paused ${time}` : `Recording ${time}`;
  useEffect(() => {
    if (!live) return;
    const before = document.title;
    document.title = tabTitle;
    return () => {
      document.title = before;
    };
  }, [live, tabTitle]);

  return (
    <Workspace>
      <WorkspaceBar>
        <p className="mr-auto flex items-center gap-2" role="timer" aria-label="Recorded time">
          <Circle
            aria-hidden="true"
            className={`size-3 fill-current ${phase === "recording" ? "animate-pulse text-pink-500" : "text-muted-foreground"}`}
          />
          <span className="font-heading text-xl font-semibold tabular-nums">{time}</span>
          <span className="text-sm text-muted-foreground">
            {phase === "paused" ? "Paused" : phase === "recording" ? "Recording" : phase === "finishing" ? "Finishing" : "Starting"}
          </span>
        </p>
        {live && micStream && (
          <Button
            variant="outline"
            aria-pressed={muted}
            onClick={() => {
              session.setMicMuted(!muted);
              setMuted(!muted);
            }}
          >
            {muted ? <MicOff /> : <Mic />}
            {muted ? "Unmute" : "Mute"}
          </Button>
        )}
        {phase === "recording" && (
          <Button variant="outline" onClick={onPause}>
            <Pause /> Pause
          </Button>
        )}
        {phase === "paused" && (
          <Button variant="outline" onClick={onResume}>
            <Play /> Resume
          </Button>
        )}
        {phase === "countdown" ? (
          <Button variant="outline" onClick={onDiscard}>
            Cancel
          </Button>
        ) : (
          <>
            <ConfirmButton
              variant="ghost"
              title="Discard this recording?"
              description="The recording stops and nothing is kept."
              confirmLabel="Discard recording"
              onConfirm={onDiscard}
              disabled={!live}
            >
              Discard
            </ConfirmButton>
            <Button onClick={onStop} disabled={!live}>
              <Square className="fill-current" /> Stop
            </Button>
          </>
        )}
      </WorkspaceBar>
      <div className="space-y-4 p-4 sm:p-5">
        {wantedSharedAudio && !session.hasSharedAudio && (
          <Notice tone="warning">
            No tab or computer sound was shared, so it won&apos;t be in this recording. To include it, start again and
            turn on “Share audio” in the browser&apos;s window.
          </Notice>
        )}
        <div className="relative mx-auto max-w-4xl overflow-hidden rounded-lg bg-black">
          <LiveVideo
            stream={session.preview}
            label="What is being recorded"
            className="mx-auto block aspect-video max-h-[60vh] w-full object-contain"
          />
          {phase === "countdown" && <Countdown onDone={onCountdownDone} />}
        </div>
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-6 gap-y-3">
          {micStream && (
            <div className="flex min-w-48 flex-1 items-center gap-3 text-sm">
              <Mic className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <MicMeter stream={micStream} muted={muted} />
            </div>
          )}
          {webcam.enabled && <WebcamOptions webcam={webcam} onChange={onWebcam} withCorner />}
        </div>
        <p className="mx-auto max-w-4xl text-sm text-muted-foreground">
          Keep this tab open and go to what you&apos;re recording. Finish here, or with the browser&apos;s own “Stop
          sharing” button: both keep the recording.
        </p>
      </div>
    </Workspace>
  );
}

function Countdown({ onDone }: { onDone: () => void }) {
  const [left, setLeft] = useState(COUNTDOWN_SECONDS);
  useEffect(() => {
    const id = window.setTimeout(() => {
      if (left > 1) setLeft(left - 1);
      else onDone();
    }, 1000);
    return () => window.clearTimeout(id);
  }, [left, onDone]);
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-black/60" role="status">
      <span className="font-heading text-8xl font-bold text-white tabular-nums">{left}</span>
    </div>
  );
}
