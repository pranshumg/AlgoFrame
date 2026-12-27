"use client";

// A row of scenes and a row of wallpapers, gliding past each other. Hover one and it comes alive.

import { useEffect, useRef, useState } from "react";
import { movingPicture, MOVING, paintMoving, type Moving } from "@/lib/backgrounds";
import { motionPaused } from "@/lib/motion";

function Tile({ item, W, H }: { item: Moving; W: number; H: number }) {
  const [src, setSrc] = useState<string | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const raf = useRef(0);
  const [live, setLive] = useState(false);

  useEffect(() => {
    let gone = false;
    const t = setTimeout(() => movingPicture(item, W, H, 1.5).then((url) => !gone && setSrc(url)), 30);
    return () => {
      gone = true;
      clearTimeout(t);
    };
  }, [item, W, H]);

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
      paintMoving(ctx, item, W, H, { time: (now - t0) / 1000, loop: 8 });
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
      onPointerEnter={(e) => e.pointerType !== "touch" && start()}
      onPointerLeave={(e) => e.pointerType !== "touch" && stop()}
      // a finger can't hover, so a tap plays and stops it
      onClick={(e) => (e.nativeEvent as PointerEvent).pointerType === "touch" && (live ? stop() : start())}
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
      {/* a tiny code window sitting on it */}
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
        <span className="text-[13px] font-semibold text-white">{item.label}</span>
        <span className={`pix flex items-center gap-1.5 text-[9.5px] ${live ? "text-[var(--ac)]" : "text-white/60"}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${live ? "pulse-dot bg-[var(--ac)]" : "bg-white/50"}`} />
          {live ? (
            "playing"
          ) : (
            <>
              <span className="hover-only">hover me</span>
              <span className="touch-only">tap me</span>
            </>
          )}
        </span>
      </div>
    </div>
  );
}

export default function ScenesWall() {
  return (
    <div className="wall-mask space-y-5">
      {[MOVING.scene, MOVING.wallpaper].map((items, r) => (
        <div key={r} className="wall-row overflow-hidden">
          {/* the time follows the length, so both rows glide at the same speed */}
          <div className={`wall-track flex w-max gap-5 ${r ? "wall-rev" : ""}`} style={{ animationDuration: `${items.length * 4.6}s` }}>
            {[...items, ...items].map((item, k) => (
              <Tile key={`${item.id}-${k}`} item={item} W={380} H={232} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
