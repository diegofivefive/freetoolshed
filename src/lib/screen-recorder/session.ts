import { AUDIO_BITS_PER_SECOND, MAX_RECORDING_MS } from "./constants";
import { createCompositor, type Compositor } from "./compositor";
import { RecordingClock } from "./recording-clock";
import { pickMimeType, stopStream } from "./stream";
import type { QualityPreset, Recording, RecordingContainer, WebcamConfig } from "./types";
import { withWebmDuration } from "./webm-duration";

export interface SessionOptions {
  display: MediaStream;
  mic: MediaStream | null;
  camera: MediaStream | null;
  webcam: WebcamConfig;
  quality: QualityPreset;
  container: RecordingContainer;
  /** Called once with the finished recording, whoever ended it. */
  onFinish: (recording: Recording) => void;
  /** Nothing usable was recorded. */
  onFail: (message: string) => void;
}

interface AudioMix {
  track: MediaStreamTrack | null;
  close: () => void;
}

/** One recordable track from the microphone and the shared tab's sound. */
function mixAudio(tracks: MediaStreamTrack[]): AudioMix {
  if (tracks.length < 2) return { track: tracks[0] ?? null, close: () => undefined };
  const context = new AudioContext();
  void context.resume().catch(() => undefined);
  const destination = context.createMediaStreamDestination();
  for (const track of tracks) {
    context.createMediaStreamSource(new MediaStream([track])).connect(destination);
  }
  return {
    track: destination.stream.getAudioTracks()[0] ?? null,
    close: () => void context.close().catch(() => undefined),
  };
}

/**
 * One recording, from chosen screen to finished file.
 *
 * Ending the share from the browser's own "Stop sharing" bar finishes the
 * recording the same way as the Stop button.
 */
export class RecordingSession {
  readonly clock = new RecordingClock();
  /** Exactly the picture being recorded. */
  readonly preview: MediaStream;
  readonly hasSharedAudio: boolean;

  private readonly recorder: MediaRecorder;
  private readonly chunks: Blob[] = [];
  private readonly mimeType: string;
  private webcam: WebcamConfig;
  private limitTimer: number | undefined;
  private settled = false;

  static async create(options: SessionOptions): Promise<RecordingSession> {
    const [screenTrack] = options.display.getVideoTracks();
    if (!screenTrack) throw new Error("The shared screen has no picture. Choose another source.");

    // The camera picture has to be drawn into the video. An MP4 can't change
    // size part-way, which a resized window would cause, so that goes through
    // the canvas too. Everything else is recorded straight from the source.
    const useCanvas =
      options.camera !== null ||
      (options.container === "mp4" && screenTrack.getSettings().displaySurface !== "monitor");
    const holder: { session: RecordingSession | null } = { session: null };
    const compositor = useCanvas
      ? await createCompositor({
          screenTrack,
          webcamTrack: options.camera?.getVideoTracks()[0] ?? null,
          getConfig: () => holder.session?.webcam ?? options.webcam,
          maxWidth: options.quality.width,
          maxHeight: options.quality.height,
          frameRate: options.quality.frameRate,
        })
      : null;
    try {
      holder.session = new RecordingSession(options, screenTrack, compositor);
      return holder.session;
    } catch (error) {
      compositor?.stop();
      throw error;
    }
  }

  private readonly audio: AudioMix;

  private constructor(
    private readonly options: SessionOptions,
    private readonly screenTrack: MediaStreamTrack,
    private readonly compositor: Compositor | null,
  ) {
    const { display, mic, quality, container } = options;
    const mimeType = pickMimeType(container);
    if (!mimeType) throw new Error("This browser can't record video. Use a current Chrome, Edge or Firefox.");
    this.mimeType = mimeType;
    this.webcam = options.webcam;

    const video = compositor?.stream.getVideoTracks()[0] ?? screenTrack;
    this.preview = new MediaStream([video]);
    const shared = display.getAudioTracks();
    this.hasSharedAudio = shared.length > 0;
    this.audio = mixAudio([...shared, ...(mic?.getAudioTracks() ?? [])]);

    try {
      const recorderOptions: MediaRecorderOptions & { videoKeyFrameIntervalDuration: number } = {
        mimeType,
        videoBitsPerSecond: quality.videoBitsPerSecond,
        audioBitsPerSecond: AUDIO_BITS_PER_SECOND,
        // A key frame every second keeps quick trims close to the chosen start.
        videoKeyFrameIntervalDuration: 1000,
      };
      this.recorder = new MediaRecorder(
        new MediaStream(this.audio.track ? [video, this.audio.track] : [video]),
        recorderOptions,
      );
    } catch (error) {
      this.audio.close();
      throw error;
    }
    this.recorder.ondataavailable = (event) => {
      if (event.data.size > 0) this.chunks.push(event.data);
    };
    // An encoder error also ends the recording; keep what was captured so far.
    this.recorder.onerror = () => this.stop();
    this.recorder.onstop = () => void this.finish();
    screenTrack.addEventListener("ended", this.handleShareEnded);
  }

  private readonly handleShareEnded = () => {
    if (this.recorder.state !== "inactive") {
      this.stop();
    } else if (this.chunks.length === 0) {
      this.fail("Sharing stopped before the recording began. Choose a screen to start again.");
    }
  };

  start(): void {
    if (this.settled || this.recorder.state !== "inactive") return;
    try {
      this.recorder.start(1000);
    } catch {
      this.fail("The recording couldn't start. Choose the screen again.");
      return;
    }
    this.clock.run();
    this.limitTimer = window.setInterval(() => {
      if (this.clock.elapsedMs() >= MAX_RECORDING_MS) this.stop();
    }, 1000);
  }

  pause(): void {
    if (this.recorder.state !== "recording") return;
    this.recorder.pause();
    this.clock.pause();
  }

  resume(): void {
    if (this.recorder.state !== "paused") return;
    this.recorder.resume();
    this.clock.run();
  }

  /** Finish and hand over the recording through onFinish. */
  stop(): void {
    this.clock.pause();
    if (this.recorder.state !== "inactive") this.recorder.stop();
  }

  setMicMuted(muted: boolean): void {
    this.options.mic?.getAudioTracks().forEach((track) => {
      track.enabled = !muted;
    });
  }

  setWebcam(config: WebcamConfig): void {
    this.webcam = config;
  }

  /** Drop the recording and release the screen, camera and microphone. */
  dispose(): void {
    this.settled = true;
    if (this.recorder.state !== "inactive") this.recorder.stop();
    this.release();
  }

  private fail(message: string): void {
    if (this.settled) return;
    this.settled = true;
    this.release();
    this.options.onFail(message);
  }

  private release(): void {
    window.clearInterval(this.limitTimer);
    this.screenTrack.removeEventListener("ended", this.handleShareEnded);
    this.compositor?.stop();
    this.audio.close();
    stopStream(this.options.display);
    stopStream(this.options.mic);
    stopStream(this.options.camera);
  }

  private async finish(): Promise<void> {
    // The browser can end the recorder itself once its tracks end.
    this.clock.pause();
    this.release();
    if (this.settled) return;
    this.settled = true;
    const { container } = this.options;
    const durationMs = this.clock.elapsedMs();
    const raw = new Blob(this.chunks, { type: `video/${container}` });
    if (raw.size === 0) {
      this.options.onFail("Nothing was captured. Record for at least a second and try again.");
      return;
    }
    const blob = container === "webm" ? await withWebmDuration(raw, durationMs) : raw;
    this.options.onFinish({ blob, mimeType: this.mimeType, container, durationMs, createdAt: new Date() });
  }
}
