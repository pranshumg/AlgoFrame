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

/**
 * Resolves once the visitor can really see the page. Chrome loads a page in secret while you are
 * still typing its address, and tabs can open in the background: an intro that starts right away
 * would be over before anyone sees it.
 */
export function whenShown(): Promise<void> {
  return new Promise((resolve) => {
    const check = () => {
      if (document.hidden) return;
      document.removeEventListener("visibilitychange", check);
      document.removeEventListener("prerenderingchange", check);
      resolve();
    };
    document.addEventListener("visibilitychange", check);
    document.addEventListener("prerenderingchange", check);
    check();
  });
}

// While the title flies together, everything else in the hero holds still, so the intro gets the
// computer to itself. The deadline is only a safety net, in case the intro never finishes.
let introUntil = 0;
export const introPlaying = () => performance.now() < introUntil;
export const startIntro = (maxMs: number) => void (introUntil = performance.now() + maxMs);
export const endIntro = () => void (introUntil = 0);
