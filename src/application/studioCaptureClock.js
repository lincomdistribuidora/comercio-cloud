// Track active recording time, not time spent paused or waiting for permission.
export const STUDIO_CAPTURE_LIMIT_MS = 175000;

export function createStudioCaptureClock({
  now = () => performance.now(),
  schedule = (callback, delay) => setTimeout(callback, delay),
  cancel = timer => clearTimeout(timer),
  limit = STUDIO_CAPTURE_LIMIT_MS,
  onLimit = () => {},
} = {}) {
  let accumulated = 0, started = null, timer = null, finished = false;
  const elapsed = () => accumulated + (started === null ? 0 : Math.max(0, now() - started));
  const clear = () => { if (timer !== null) cancel(timer); timer = null; };
  function pause() {
    if (started !== null) { accumulated = elapsed(); started = null; }
    clear();
  }
  function resume() {
    if (finished || started !== null) return;
    started = now();
    timer = schedule(() => {
      pause();
      onLimit();
    }, Math.max(0, limit - accumulated));
  }
  function finish() {
    pause();
    finished = true;
    return accumulated / 1000;
  }
  return { elapsed, pause, resume, finish };
}
