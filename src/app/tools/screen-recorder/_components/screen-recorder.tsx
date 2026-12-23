"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ToolGuide } from "@/components/shared/tool-guide";
import { QUALITY_PRESETS } from "@/lib/screen-recorder/constants";
import { RecordingSession } from "@/lib/screen-recorder/session";
import { loadPrefs, savePrefs } from "@/lib/screen-recorder/storage";
import {
  canRecordScreen,
  isLive,
  requestCamera,
  requestDisplayStream,
  requestMicrophone,
  stopStream,
  supportedContainers,
} from "@/lib/screen-recorder/stream";
import type { RecorderPrefs, Recording, WebcamConfig } from "@/lib/screen-recorder/types";
import { GUIDE_SECTIONS } from "./content";
import { RecordingPanel, type LivePhase } from "./recording-panel";
import { ReviewPanel } from "./review-panel";
import { SetupPanel, type DeviceChoice, type DeviceKind } from "./setup-panel";
import { useUnsavedGuard } from "./use-unsaved-guard";

type Streams = Record<DeviceKind, MediaStream | null>;
const NO_STREAMS: Streams = { mic: null, camera: null };

type Stage =
  | { name: "setup" }
  | { name: "live"; session: RecordingSession; phase: LivePhase }
  | { name: "review"; recording: Recording; url: string; saved: boolean };

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "The recording couldn't start. Try again.";
}

export function ScreenRecorder() {
  const [prefs, setPrefs] = useState(loadPrefs);
  const [containers] = useState(supportedContainers);
  const [supported] = useState(canRecordScreen);
  const [stage, setStage] = useState<Stage>({ name: "setup" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [streams, setStreams] = useState<Streams>(NO_STREAMS);
  const [devices, setDevices] = useState<Record<DeviceKind, DeviceChoice[]>>({ mic: [], camera: [] });
  const [deviceIds, setDeviceIds] = useState<Record<DeviceKind, string>>({ mic: "", camera: "" });

  // What must be released if the visitor leaves the page.
  const held = useRef<{ streams: Streams; session: RecordingSession | null; url: string | null; mounted: boolean }>({
    streams: NO_STREAMS,
    session: null,
    url: null,
    mounted: true,
  });

  useEffect(() => {
    const current = held.current;
    current.mounted = true;
    return () => {
      current.mounted = false;
      current.session?.dispose();
      stopStream(current.streams.mic);
      stopStream(current.streams.camera);
      if (current.url) URL.revokeObjectURL(current.url);
    };
  }, []);

  useUnsavedGuard(stage.name === "live" || (stage.name === "review" && !stage.saved));

  const updatePrefs = (patch: Partial<RecorderPrefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    savePrefs(next);
  };

  const updateWebcam = (patch: Partial<WebcamConfig>) => {
    const webcam = { ...prefs.webcam, ...patch };
    updatePrefs({ webcam });
    if (stage.name === "live") stage.session.setWebcam(webcam);
  };

  const holdStream = (kind: DeviceKind, stream: MediaStream | null) => {
    if (held.current.streams[kind] !== stream) stopStream(held.current.streams[kind]);
    const next = { ...held.current.streams, [kind]: stream };
    held.current.streams = next;
    setStreams(next);
  };

  const openDevice = async (kind: DeviceKind, id?: string): Promise<MediaStream> => {
    const deviceId = id ?? deviceIds[kind];
    const stream = kind === "mic" ? await requestMicrophone(deviceId) : await requestCamera(deviceId);
    if (!held.current.mounted) {
      stopStream(stream);
      return stream;
    }
    holdStream(kind, stream);
    // Device names are only available once access is given.
    const all = await navigator.mediaDevices.enumerateDevices().catch(() => []);
    const wanted = kind === "mic" ? "audioinput" : "videoinput";
    const choices = all
      .filter((device) => device.kind === wanted && device.deviceId)
      .map((device, i) => ({
        id: device.deviceId,
        label: device.label || `${kind === "mic" ? "Microphone" : "Camera"} ${i + 1}`,
      }));
    setDevices((before) => ({ ...before, [kind]: choices }));
    return stream;
  };

  const testDevice = async (kind: DeviceKind, id?: string) => {
    setError(null);
    try {
      await openDevice(kind, id);
    } catch (problem) {
      setError(messageOf(problem));
    }
  };

  const toggleDevice = (kind: DeviceKind, on: boolean) => {
    if (kind === "mic") updatePrefs({ audioSources: { ...prefs.audioSources, mic: on } });
    else updateWebcam({ enabled: on });
    if (on) void testDevice(kind);
    else holdStream(kind, null);
  };

  const backToSetup = (message: string | null) => {
    held.current.session = null;
    held.current.streams = NO_STREAMS;
    setStreams(NO_STREAMS);
    setError(message);
    setStage({ name: "setup" });
  };

  const start = async () => {
    setError(null);
    setBusy(true);
    const preset = QUALITY_PRESETS[prefs.quality];
    let display: MediaStream | null = null;
    try {
      // First, while the click still counts as permission to open the picker.
      display = await requestDisplayStream(preset, prefs.audioSources.system);
      const current = held.current.streams;
      const mic = prefs.audioSources.mic ? (isLive(current.mic) ? current.mic : await openDevice("mic")) : null;
      const camera = prefs.webcam.enabled ? (isLive(current.camera) ? current.camera : await openDevice("camera")) : null;
      const session = await RecordingSession.create({
        display,
        mic,
        camera,
        webcam: prefs.webcam,
        quality: preset,
        container: containers.includes(prefs.container) ? prefs.container : containers[0],
        onFinish: (recording) => {
          if (!held.current.mounted) return;
          const url = URL.createObjectURL(recording.blob);
          held.current = { ...held.current, session: null, streams: NO_STREAMS, url };
          setStreams(NO_STREAMS);
          setStage({ name: "review", recording, url, saved: false });
        },
        onFail: backToSetup,
      });
      if (!held.current.mounted) {
        session.dispose();
        return;
      }
      held.current.session = session;
      if (display.getVideoTracks()[0]?.readyState === "ended") {
        session.dispose();
        backToSetup("Sharing stopped before the recording began. Choose a screen to start again.");
        return;
      }
      if (!prefs.countdown) session.start();
      setStage({ name: "live", session, phase: prefs.countdown ? "countdown" : "recording" });
    } catch (problem) {
      stopStream(display);
      setError(messageOf(problem));
    } finally {
      setBusy(false);
    }
  };

  const setPhase = (phase: LivePhase) =>
    setStage((now) => (now.name === "live" ? { ...now, phase } : now));

  const session = stage.name === "live" ? stage.session : null;
  const beginRecording = useCallback(() => {
    if (!session) return;
    // Set the phase first: start() can fail and return to setup.
    setStage((now) => (now.name === "live" ? { ...now, phase: "recording" } : now));
    session.start();
  }, [session]);

  return (
    <>
      {stage.name === "setup" && (
        <SetupPanel
          prefs={prefs}
          supported={supported}
          containers={containers}
          busy={busy}
          error={error}
          micStream={streams.mic}
          cameraStream={streams.camera}
          devices={devices}
          deviceIds={deviceIds}
          onPrefs={updatePrefs}
          onWebcam={updateWebcam}
          onToggleDevice={toggleDevice}
          onTest={(kind) => void testDevice(kind)}
          onDevice={(kind, id) => {
            setDeviceIds((before) => ({ ...before, [kind]: id }));
            void testDevice(kind, id);
          }}
          onStart={() => void start()}
        />
      )}
      {stage.name === "live" && (
        <RecordingPanel
          session={stage.session}
          phase={stage.phase}
          micStream={streams.mic}
          webcam={prefs.webcam}
          wantedSharedAudio={prefs.audioSources.system}
          onCountdownDone={beginRecording}
          onPause={() => {
            stage.session.pause();
            setPhase("paused");
          }}
          onResume={() => {
            stage.session.resume();
            setPhase("recording");
          }}
          onStop={() => {
            setPhase("finishing");
            stage.session.stop();
          }}
          onDiscard={() => {
            stage.session.dispose();
            backToSetup(null);
          }}
          onWebcam={updateWebcam}
        />
      )}
      {stage.name === "review" && (
        <ReviewPanel
          recording={stage.recording}
          url={stage.url}
          saved={stage.saved}
          onSaved={() => setStage((now) => (now.name === "review" ? { ...now, saved: true } : now))}
          onRecordAgain={() => {
            URL.revokeObjectURL(stage.url);
            held.current.url = null;
            setStage({ name: "setup" });
          }}
        />
      )}
      <ToolGuide sections={GUIDE_SECTIONS} />
    </>
  );
}
