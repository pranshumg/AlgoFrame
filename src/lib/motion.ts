// A shared pause switch for canvas animations.
// While the theme reveal runs, canvases skip their frames so the circle gets the main thread
// to itself (Chrome animates clip-path on the main thread, so busy frames made it stutter).

let paused = false;
let timer: ReturnType<typeof setTimeout> | undefined;

export const motionPaused = () => paused;

/** Pause canvas animations until `done` settles (or `maxMs` passes, whichever is first). */
export function pauseMotion(done: Promise<unknown>, maxMs = 1200) {
  paused = true;
  clearTimeout(timer);
  const resume = () => {
    clearTimeout(timer);
    paused = false;
  };
  timer = setTimeout(resume, maxMs);
  done.then(resume, resume);
}
