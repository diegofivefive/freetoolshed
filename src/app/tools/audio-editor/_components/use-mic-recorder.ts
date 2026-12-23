"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { requestMicrophone, stopStream } from "@/lib/screen-recorder/stream";

interface MicRecording {
  stream: MediaStream;
  startedAt: number;
}

/** Records the microphone to a blob the browser can decode. */
export function useMicRecorder(onDone: (blob: Blob) => void) {
  const [recording, setRecording] = useState<MicRecording | null>(null);
  const [seconds, setSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  });

  useEffect(() => {
    if (!recording) return;
    const id = window.setInterval(() => setSeconds((performance.now() - recording.startedAt) / 1000), 100);
    return () => window.clearInterval(id);
  }, [recording]);

  const end = useCallback((keep: boolean) => {
    const recorder = recorderRef.current;
    recorderRef.current = null;
    if (!recorder) return;
    if (!keep) recorder.onstop = null;
    if (recorder.state !== "inactive") recorder.stop();
    stopStream(recorder.stream);
    setRecording(null);
  }, []);

  useEffect(() => () => end(false), [end]);

  /** Throws an error with a readable message when there is no microphone access. */
  const start = async () => {
    const stream = await requestMicrophone();
    const recorder = new MediaRecorder(stream, { audioBitsPerSecond: 192_000 });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    recorder.onstop = () => {
      // Also runs when the microphone is unplugged.
      stopStream(stream);
      recorderRef.current = null;
      setRecording(null);
      if (chunks.length > 0) doneRef.current(new Blob(chunks, { type: recorder.mimeType }));
    };
    recorderRef.current = recorder;
    recorder.start(250);
    setSeconds(0);
    setRecording({ stream, startedAt: performance.now() });
  };

  return { recording, seconds, start, stop: () => end(true), cancel: () => end(false) };
}
