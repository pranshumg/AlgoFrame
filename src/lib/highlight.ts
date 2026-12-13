"use client";

import type { Highlighted } from "./highlight-core";

export type { Token, Highlighted } from "./highlight-core";

// Highlighting runs in a background worker (see highlight.worker.ts). If workers are
// unavailable or the worker fails, it quietly falls back to running on the page.

type Pending = { resolve: (h: Highlighted) => void; reject: (e: unknown) => void; args: [string, string, string] };

let worker: Worker | null = null;
let workerBroken = false;
let nextId = 1;
const pending = new Map<number, Pending>();

function getWorker(): Worker | null {
  if (worker || workerBroken) return worker;
  if (typeof window === "undefined" || typeof Worker === "undefined") return null;
  try {
    worker = new Worker(new URL("./highlight.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<{ id: number; result?: Highlighted; error?: string }>) => {
      const p = pending.get(e.data.id);
      if (!p) return;
      pending.delete(e.data.id);
      if (e.data.result) p.resolve(e.data.result);
      else p.reject(new Error(e.data.error ?? "highlight failed"));
    };
    worker.onerror = () => {
      // The worker could not start or crashed: finish everything waiting on the page instead.
      workerBroken = true;
      worker?.terminate();
      worker = null;
      const waiting = [...pending.values()];
      pending.clear();
      for (const p of waiting) onPage(...p.args).then(p.resolve, p.reject);
    };
  } catch {
    workerBroken = true;
    worker = null;
  }
  return worker;
}

async function onPage(code: string, lang: string, theme: string): Promise<Highlighted> {
  const { highlightNow } = await import("./highlight-core");
  return highlightNow(code, lang, theme);
}

/** Turn code into coloured tokens. Same result as before; the work just happens off the page. */
export function highlight(code: string, lang: string, theme: string): Promise<Highlighted> {
  const w = getWorker();
  if (!w) return onPage(code, lang, theme);
  return new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject, args: [code, lang, theme] });
    w.postMessage({ id, code, lang, theme });
  });
}
