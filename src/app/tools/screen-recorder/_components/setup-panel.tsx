"use client";

import type { ReactNode } from "react";
import { Mic, Monitor, Video, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Field, Notice, Workspace, WorkspaceBar, WorkspaceSplit } from "@/components/shared/workspace";
import { formatBytes } from "@/lib/download";
import { QUALITY_ORDER, QUALITY_PRESETS } from "@/lib/screen-recorder/constants";
import { estimateFileSize } from "@/lib/screen-recorder/format";
import type { RecorderPrefs, RecordingContainer, WebcamConfig } from "@/lib/screen-recorder/types";
import { MicMeter } from "./mic-meter";
import { WebcamLayout, WebcamOptions } from "./webcam-options";

export interface DeviceChoice {
  id: string;
  label: string;
}

export type DeviceKind = "mic" | "camera";

interface SetupPanelProps {
  prefs: RecorderPrefs;
  supported: boolean;
  containers: RecordingContainer[];
  busy: boolean;
  error: string | null;
  micStream: MediaStream | null;
  cameraStream: MediaStream | null;
  devices: Record<DeviceKind, DeviceChoice[]>;
  deviceIds: Record<DeviceKind, string>;
  onPrefs: (patch: Partial<RecorderPrefs>) => void;
  onWebcam: (patch: Partial<WebcamConfig>) => void;
  onToggleDevice: (kind: DeviceKind, on: boolean) => void;
  onTest: (kind: DeviceKind) => void;
  onDevice: (kind: DeviceKind, id: string) => void;
  onStart: () => void;
}

export function SetupPanel(props: SetupPanelProps) {
  const { prefs, supported, containers, busy, error, micStream, cameraStream } = props;
  const preset = QUALITY_PRESETS[prefs.quality];
  const container = containers.includes(prefs.container) ? prefs.container : (containers[0] ?? "webm");

  return (
    <Workspace>
      <WorkspaceBar>
        <p className="mr-auto text-sm text-muted-foreground">
          Choose your sound and camera, then pick a tab, window or screen.
        </p>
        <Button size="lg" onClick={props.onStart} disabled={!supported || busy} className="w-full sm:w-auto">
          <Monitor />
          {busy ? "Waiting for your browser…" : "Choose screen and record"}
        </Button>
      </WorkspaceBar>
      {(error || !supported) && (
        <div className="space-y-2 px-4 pt-4 sm:px-5">
          {!supported && (
            <Notice tone="warning">
              This browser can&apos;t record the screen. Phones and tablets don&apos;t allow it: open this page in
              Chrome, Edge, Firefox or Safari on a computer.
            </Notice>
          )}
          {error && <Notice tone="error">{error}</Notice>}
        </div>
      )}
      <WorkspaceSplit
        aside={
          <>
            <Field
              label="Quality"
              hint={`Up to ${preset.width} × ${preset.height} at 30 frames a second, around ${formatBytes(
                estimateFileSize(60, preset.videoBitsPerSecond),
              )} a minute at most. Still screens take less.`}
            >
              <Segmented
                label="Quality"
                className="flex"
                value={prefs.quality}
                onValueChange={(quality) => props.onPrefs({ quality })}
                options={QUALITY_ORDER.map((id) => ({ value: id, label: QUALITY_PRESETS[id].label }))}
              />
            </Field>
            {containers.length > 1 && (
              <Field
                label="Record as"
                hint={
                  container === "mp4"
                    ? "Plays almost anywhere. No converting afterwards."
                    : "Plays in browsers and VLC. Converting to MP4 later takes a while."
                }
              >
                <Segmented
                  label="Record as"
                  className="flex"
                  value={container}
                  onValueChange={(value) => props.onPrefs({ container: value })}
                  options={containers.map((id) => ({ value: id, label: id === "mp4" ? "MP4" : "WebM" }))}
                />
              </Field>
            )}
            <label className="flex items-center justify-between gap-3 text-sm font-medium">
              3-second countdown
              <Switch checked={prefs.countdown} onCheckedChange={(countdown) => props.onPrefs({ countdown })} />
            </label>
          </>
        }
      >
        <div className="divide-y divide-border">
          <Source
            icon={<Mic />}
            title="Microphone"
            detail="Your voice, over the screen."
            checked={prefs.audioSources.mic}
            onChange={(on) => props.onToggleDevice("mic", on)}
          >
            {micStream ? (
              <div className="grid items-center gap-3 sm:grid-cols-[14rem_1fr]">
                <DeviceSelect {...props} kind="mic" label="Microphone to use" />
                <MicMeter stream={micStream} />
              </div>
            ) : (
              <Button variant="outline" size="sm" onClick={() => props.onTest("mic")}>
                Test microphone
              </Button>
            )}
          </Source>
          <Source
            icon={<Volume2 />}
            title="Tab or computer sound"
            detail="Also turn on “Share audio” in the browser's window. Chrome and Edge support it; Firefox and Safari don't."
            checked={prefs.audioSources.system}
            onChange={(system) => props.onPrefs({ audioSources: { ...prefs.audioSources, system } })}
          />
          <Source
            icon={<Video />}
            title="Webcam bubble"
            detail="Your face in a corner of the video."
            checked={prefs.webcam.enabled}
            onChange={(on) => props.onToggleDevice("camera", on)}
          >
            <div className="space-y-3">
              <WebcamLayout webcam={prefs.webcam} onChange={props.onWebcam} stream={cameraStream} />
              <WebcamOptions webcam={prefs.webcam} onChange={props.onWebcam} />
              {cameraStream ? (
                <div className="max-w-56">
                  <DeviceSelect {...props} kind="camera" label="Camera to use" />
                </div>
              ) : (
                <Button variant="outline" size="sm" onClick={() => props.onTest("camera")}>
                  Preview camera
                </Button>
              )}
            </div>
          </Source>
        </div>
      </WorkspaceSplit>
    </Workspace>
  );
}

function Source({
  icon,
  title,
  detail,
  checked,
  onChange,
  children,
}: {
  icon: ReactNode;
  title: string;
  detail: string;
  checked: boolean;
  onChange: (on: boolean) => void;
  children?: ReactNode;
}) {
  return (
    <div className="py-4 first:pt-0 last:pb-0">
      <label className="flex cursor-pointer items-start gap-3">
        <span className="mt-0.5 text-muted-foreground [&_svg]:size-5" aria-hidden="true">
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{title}</span>
          <span className="block text-sm text-muted-foreground">{detail}</span>
        </span>
        <Switch checked={checked} onCheckedChange={onChange} aria-label={title} />
      </label>
      {checked && children && <div className="mt-3 sm:pl-8">{children}</div>}
    </div>
  );
}

function DeviceSelect({
  kind,
  label,
  devices,
  deviceIds,
  onDevice,
}: Pick<SetupPanelProps, "devices" | "deviceIds" | "onDevice"> & { kind: DeviceKind; label: string }) {
  const choices = devices[kind];
  if (choices.length < 2) {
    return <p className="truncate text-sm text-muted-foreground">{choices[0]?.label ?? "Default device"}</p>;
  }
  return (
    <Select
      value={deviceIds[kind] || choices[0].id}
      onValueChange={(id) => id && onDevice(kind, id)}
      items={choices.map((choice) => ({ value: choice.id, label: choice.label }))}
    >
      <SelectTrigger aria-label={label} className="w-full min-w-0">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {choices.map((choice) => (
          <SelectItem key={choice.id} value={choice.id}>
            {choice.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
