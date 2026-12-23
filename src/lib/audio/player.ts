import { clipDuration, toAudioBuffer } from "./clip";
import type { Clip, Region } from "./types";

interface Playing {
  source: AudioBufferSourceNode;
  startedAt: number;
  from: number;
  region: Region;
  loop: boolean;
}

/** Plays one clip at a time and knows where it is. */
export class Player {
  private context: AudioContext | null = null;
  private gain: GainNode | null = null;
  private playing: Playing | null = null;
  private volume = 1;
  private cache: { clip: Clip; buffer: AudioBuffer } | null = null;

  getContext(): AudioContext {
    if (!this.context) {
      this.context = new AudioContext();
      this.gain = this.context.createGain();
      this.gain.gain.value = this.volume;
      this.gain.connect(this.context.destination);
    }
    return this.context;
  }

  setVolume(volume: number): void {
    this.volume = volume;
    if (this.gain) this.gain.gain.value = volume;
  }

  /** Play `region`, starting at `from`. */
  play(clip: Clip, region: Region, from: number, loop: boolean, onEnd: () => void): void {
    this.stop();
    const context = this.getContext();
    void context.resume();
    if (this.cache?.clip !== clip) this.cache = { clip, buffer: toAudioBuffer(clip) };
    const source = context.createBufferSource();
    source.buffer = this.cache.buffer;
    if (this.gain) source.connect(this.gain);
    if (loop) {
      source.loop = true;
      source.loopStart = region.start;
      source.loopEnd = region.end;
      source.start(0, from);
    } else {
      source.start(0, from, Math.max(0, region.end - from));
    }
    source.onended = () => {
      if (this.playing?.source !== source) return;
      this.playing = null;
      onEnd();
    };
    this.playing = { source, startedAt: context.currentTime, from, region, loop };
  }

  /** Current position in seconds, or null when nothing plays. */
  position(): number | null {
    if (!this.playing || !this.context) return null;
    const { startedAt, from, region, loop } = this.playing;
    const at = from + Math.max(0, this.context.currentTime - startedAt);
    if (at <= region.end) return at;
    const length = region.end - region.start;
    return loop && length > 0 ? region.start + ((at - region.start) % length) : region.end;
  }

  stop(): void {
    const { playing } = this;
    this.playing = null;
    if (!playing) return;
    playing.source.onended = null;
    playing.source.stop();
    playing.source.disconnect();
  }

  dispose(): void {
    this.stop();
    this.cache = null;
    void this.context?.close().catch(() => undefined);
    this.context = null;
    this.gain = null;
  }
}

/** Where Play should start: at the cursor, unless it's outside the part to play. */
export function playRange(clip: Clip, selection: Region | null, cursor: number): { region: Region; from: number } {
  const region = selection ?? { start: 0, end: clipDuration(clip) };
  const inside = cursor >= region.start && cursor < region.end - 0.02;
  return { region, from: inside ? cursor : region.start };
}
