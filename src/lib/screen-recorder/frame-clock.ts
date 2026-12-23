/**
 * A steady timer for drawing frames while the tab is in the background.
 *
 * requestAnimationFrame stops in hidden tabs and window timers slow to about
 * one tick a second, which froze recordings as soon as the visitor switched to
 * the thing they were recording. Timers inside a worker are not slowed down.
 */
export interface FrameClock {
  stop: () => void;
}

export function startFrameClock(fps: number, onTick: () => void): FrameClock {
  const interval = 1000 / fps;
  let stopped = false;
  let stopSource: () => void;

  const tick = () => {
    if (!stopped) onTick();
  };

  const startWindowTimer = () => {
    const id = window.setInterval(tick, interval);
    stopSource = () => window.clearInterval(id);
  };

  try {
    const source = `setInterval(() => postMessage(0), ${interval});`;
    const url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
    const worker = new Worker(url);
    stopSource = () => {
      worker.terminate();
      URL.revokeObjectURL(url);
    };
    worker.onmessage = tick;
    worker.onerror = () => {
      stopSource();
      if (!stopped) startWindowTimer();
    };
  } catch {
    startWindowTimer();
  }

  return {
    stop: () => {
      stopped = true;
      stopSource();
    },
  };
}
