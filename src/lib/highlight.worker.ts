/// <reference lib="webworker" />
// Runs Shiki in the background, so preparing a big grammar (C++ takes ~0.5s the
// first time) never freezes the page's animations, scrolling or typing.
import { highlightNow } from "./highlight-core";

type Req = { id: number; code: string; lang: string; theme: string };

self.onmessage = async (e: MessageEvent<Req>) => {
  const { id, code, lang, theme } = e.data;
  try {
    const result = await highlightNow(code, lang, theme);
    self.postMessage({ id, result });
  } catch (err) {
    self.postMessage({ id, error: String(err) });
  }
};
