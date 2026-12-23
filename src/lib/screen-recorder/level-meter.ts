export interface LevelMeter {
  /** Loudness right now, 0 to 1 on a decibel scale. */
  read: () => number;
  stop: () => void;
}

/** Map a peak amplitude to 0..1, where -60 dB is silence and 0 dB is full scale. */
export function peakToLevel(peak: number): number {
  if (peak <= 0) return 0;
  return Math.min(1, Math.max(0, (20 * Math.log10(peak) + 60) / 60));
}

export function createLevelMeter(stream: MediaStream): LevelMeter {
  const context = new AudioContext();
  void context.resume().catch(() => undefined);
  const source = context.createMediaStreamSource(stream);
  const analyser = context.createAnalyser();
  analyser.fftSize = 1024;
  source.connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  return {
    read: () => {
      analyser.getFloatTimeDomainData(samples);
      let peak = 0;
      for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
      return peakToLevel(peak);
    },
    stop: () => {
      source.disconnect();
      void context.close().catch(() => undefined);
    },
  };
}
