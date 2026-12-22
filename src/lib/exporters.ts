"use client";

// Video and GIF export for animations. Everything runs in the browser.
//  - MP4: WebCodecs H.264 encoder + mp4-muxer (Chrome, Edge, Brave, Safari 16.4+).
//  - WebM fallback: MediaRecorder on the canvas, in real time (Firefox without WebCodecs).
//  - GIF: gifenc, one palette per frame.

import { safeScale } from "./render";
import { drawAnimFrame, type Prepared } from "./animate";

export type Progress = (done: number, total: number) => void;

export class Cancelled extends Error {
  constructor() {
    super("cancelled");
  }
}

/** Video sizes must be even numbers. */
export const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

function frameCanvas(P: Prepared, scale: number) {
  scale = safeScale(P.W, P.H, scale);
  const c = document.createElement("canvas");
  c.width = even(P.W * scale);
  c.height = even(P.H * scale);
  const ctx = c.getContext("2d", { willReadFrequently: false })!;
  // Exact scale so the frame fills the even-sized canvas.
  return { c, ctx, sx: c.width / P.W, sy: c.height / P.H };
}

function draw(ctx: CanvasRenderingContext2D, P: Prepared, t: number, sx: number, sy: number) {
  drawAnimFrame(ctx, P, t, sx, sy);
}

export function supportsMp4(): boolean {
  return typeof window !== "undefined" && "VideoEncoder" in window && "VideoFrame" in window;
}

async function pickCodec(width: number, height: number, fps: number): Promise<string | null> {
  const candidates = ["avc1.640034", "avc1.640033", "avc1.4d0033", "avc1.42003e", "avc1.42001f"];
  for (const codec of candidates) {
    try {
      const r = await VideoEncoder.isConfigSupported({ codec, width, height, bitrate: 8_000_000, framerate: fps });
      if (r.supported) return codec;
    } catch {
      /* try the next one */
    }
  }
  return null;
}

/** The scale a video is really exported at: H.264 tops out around 4096 px wide in most browsers. */
export function videoScale(W: number, H: number, scale: number) {
  if (!supportsMp4()) return safeScale(W, H, Math.min(scale, 2)); // WebM
  let s = scale;
  while (s > 1 && (W * s > 4096 || H * s > 2304)) s -= 0.5;
  return safeScale(W, H, s);
}

/** Encode the animation as an H.264 MP4. */
export async function exportMp4(P: Prepared, scale: number, fps: number, onProgress: Progress, signal: AbortSignal): Promise<Blob> {
  const { Muxer, ArrayBufferTarget } = await import("mp4-muxer");
  const { c, ctx, sx, sy } = frameCanvas(P, videoScale(P.W, P.H, scale));
  const codec = await pickCodec(c.width, c.height, fps);
  if (!codec) throw new Error("This browser can't encode H.264 video at this size. Try 1x, or export a GIF.");

  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: { codec: "avc", width: c.width, height: c.height, frameRate: fps },
    fastStart: "in-memory",
  });
  let failure: unknown = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => (failure = e),
  });
  const px = c.width * c.height;
  encoder.configure({
    codec,
    width: c.width,
    height: c.height,
    bitrate: Math.min(20_000_000, Math.max(3_000_000, px * fps * 0.12)),
    framerate: fps,
  });

  const total = Math.max(1, Math.ceil(P.duration * fps));
  try {
    for (let i = 0; i <= total; i++) {
      if (signal.aborted) throw new Cancelled();
      if (failure) throw failure;
      draw(ctx, P, Math.min(P.duration, i / fps), sx, sy);
      const frame = new VideoFrame(c, { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) });
      encoder.encode(frame, { keyFrame: i % (fps * 2) === 0 });
      frame.close();
      while (encoder.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 4));
      if (i % 4 === 0) {
        onProgress(i, total);
        await new Promise((r) => setTimeout(r, 0));
      }
    }
    await encoder.flush();
    if (failure) throw failure;
  } finally {
    if (encoder.state !== "closed") encoder.close();
  }
  muxer.finalize();
  onProgress(total, total);
  return new Blob([muxer.target.buffer], { type: "video/mp4" });
}

/** Real-time WebM recording for browsers without WebCodecs. */
export async function exportWebm(P: Prepared, scale: number, fps: number, onProgress: Progress, signal: AbortSignal): Promise<Blob> {
  const { c, ctx, sx, sy } = frameCanvas(P, Math.min(scale, 2));
  const stream = c.captureStream(fps);
  const mime = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m));
  if (!mime) throw new Error("This browser can't record video. Export a GIF instead.");
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const stopped = new Promise<void>((r) => (rec.onstop = () => r()));
  draw(ctx, P, 0, sx, sy);
  rec.start();
  const t0 = performance.now();
  await new Promise<void>((resolve, reject) => {
    const tick = () => {
      if (signal.aborted) return reject(new Cancelled());
      const t = (performance.now() - t0) / 1000;
      draw(ctx, P, Math.min(t, P.duration), sx, sy);
      onProgress(Math.min(t, P.duration), P.duration);
      if (t >= P.duration + 0.15) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }).finally(() => rec.state !== "inactive" && rec.stop());
  await stopped;
  return new Blob(chunks, { type: "video/webm" });
}

/** Animated GIF, looping forever. Kept at 1x and up to 20 fps so files stay shareable. */
export async function exportGif(P: Prepared, scale: number, onProgress: Progress, signal: AbortSignal): Promise<Blob> {
  const { GIFEncoder, quantize, applyPalette } = await import("gifenc");
  const fps = 20;
  const { c, ctx, sx, sy } = frameCanvas(P, Math.min(scale, 1.5));
  const gif = GIFEncoder();
  const total = Math.max(1, Math.ceil(P.duration * fps));
  for (let i = 0; i <= total; i++) {
    if (signal.aborted) throw new Cancelled();
    draw(ctx, P, Math.min(P.duration, i / fps), sx, sy);
    const { data } = ctx.getImageData(0, 0, c.width, c.height);
    const palette = quantize(data, 256, { format: "rgb565" });
    const index = applyPalette(data, palette, "rgb565");
    gif.writeFrame(index, c.width, c.height, { palette, delay: Math.round(1000 / fps), repeat: 0 });
    if (i % 2 === 0) {
      onProgress(i, total);
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  gif.finish();
  onProgress(total, total);
  return new Blob([gif.bytes() as Uint8Array<ArrayBuffer>], { type: "image/gif" });
}
