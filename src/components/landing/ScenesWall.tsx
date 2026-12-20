"use client";

// Two rows of scene backgrounds gliding in opposite directions. Hover one and it comes alive.

import { useEffect, useRef, useState } from "react";
import { paintScene, sceneDataUrl, SCENES, type SceneId } from "@/lib/scenes";
import { motionPaused } from "@/lib/motion";

const W = 320;
const H = 196;

function Tile({ id, label }: { id: SceneId; label: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const raf = useRef(0);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setSrc(sceneDataUrl(id, W, H, 1.5)), 30);
    return () => clearTimeout(t);
  }, [id]);

  const start = () => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const c = canvas.current;
    if (!c) return;
    c.width = W * 1.5;
    c.height = H * 1.5;
    const ctx = c.getContext("2d")!;
    ctx.setTransform(1.5, 0, 0, 1.5, 0, 0);
    const t0 = performance.now();
    setLive(true);
    const tick = (now: number) => {
      if (motionPaused()) {
        raf.current = requestAnimationFrame(tick);
        return;
      }
      paintScene(ctx, id, W, H, { time: (now - t0) / 1000, loop: 8 });
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };
  const stop = () => {
    cancelAnimationFrame(raf.current);
    setLive(false);
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  return (
    <div
      onPointerEnter={start}
      onPointerLeave={stop}
      className="scene-tile group relative shrink-0 overflow-hidden rounded-[18px] border border-[var(--line-2)] bg-[var(--panel-2)]"
      style={{ width: W, height: H }}
    >
      {src && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
      )}
      <canvas
        ref={canvas}
        className={`absolute inset-0 h-full w-full transition-opacity duration-300 ${live ? "opacity-100" : "opacity-0"}`}
        aria-hidden="true"
      />
      {/* a tiny code window sitting on the scene */}
      <div className="absolute left-1/2 top-1/2 w-[58%] -translate-x-1/2 -translate-y-1/2 rounded-[10px] border border-white/10 bg-[#14121c]/90 p-2.5 shadow-[0_14px_30px_-10px_rgba(0,0,0,0.7)] transition duration-500 group-hover:scale-[1.06]">
        <div className="mb-2 flex gap-1">
          <i className="h-1.5 w-1.5 rounded-full bg-[#ff5f57]" />
          <i className="h-1.5 w-1.5 rounded-full bg-[#febc2e]" />
          <i className="h-1.5 w-1.5 rounded-full bg-[#28c840]" />
        </div>
        <div className="space-y-1.5">
          <span className="block h-1.5 w-[70%] rounded-full bg-[#bb9af7]" />
          <span className="ml-3 block h-1.5 w-[55%] rounded-full bg-[#7aa2f7]" />
          <span className="ml-3 block h-1.5 w-[40%] rounded-full bg-[#9ece6a]" />
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 to-transparent px-3.5 pb-2.5 pt-8">
        <span className="text-[13px] font-semibold text-white">{label}</span>
        <span className={`pix flex items-center gap-1.5 text-[9.5px] ${live ? "text-[var(--ac)]" : "text-white/60"}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${live ? "pulse-dot bg-[var(--ac)]" : "bg-white/50"}`} />
          {live ? "playing" : "hover me"}
        </span>
      </div>
    </div>
  );
}

export default function ScenesWall() {
  const half = Math.ceil(SCENES.length / 2);
  const rows = [SCENES.slice(0, half), SCENES.slice(half)];
  return (
    <div className="wall-mask space-y-5">
      {rows.map((row, r) => (
        <div key={r} className="wall-row overflow-hidden">
          <div className={`wall-track flex w-max gap-5 ${r ? "wall-rev" : ""}`}>
            {[...row, ...row].map((sc, k) => (
              <Tile key={`${sc.id}-${k}`} id={sc.id} label={sc.label} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
