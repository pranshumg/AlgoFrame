"use client";

// Carousel export: splits the code across fixed-size slides (1080×1080 or 1080×1350 at 2x),
// previews them, and downloads a PDF (what LinkedIn takes for document carousels) or a
// zip of PNGs (for X / Instagram).

import { useEffect, useMemo, useState } from "react";
import { zipSync } from "fflate";
import { buildDeck, renderSlide, type Ratio } from "@/lib/compose";
import { ensureFont } from "@/lib/fonts";
import { makePdf } from "@/lib/pdf";
import type { RenderInput } from "@/lib/render";
import { Segmented } from "./ui";

const SCALE = 2;

export default function CarouselDialog({
  input,
  baseName,
  onClose,
  notify,
}: {
  input: RenderInput;
  baseName: string;
  onClose: () => void;
  notify: (msg: string, ok?: boolean) => void;
}) {
  const [ratio, setRatio] = useState<Ratio>("portrait");
  // Previews are stored with the deck they were drawn from, so they can never get out of step.
  const [thumbs, setThumbs] = useState<{ deck: ReturnType<typeof buildDeck>; urls: string[] } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [fontsReady, setFontsReady] = useState(false);

  useEffect(() => {
    ensureFont(input.s.font).then(() => setFontsReady(true));
  }, [input.s.font]);

  const deck = useMemo(() => (fontsReady ? buildDeck(input, ratio) : null), [input, ratio, fontsReady]);

  // Small previews of every slide.
  useEffect(() => {
    if (!deck) return;
    const urls = deck.slides.map((_, i) => renderSlide(deck, i, input, 0.5).toDataURL("image/png"));
    setThumbs({ deck, urls });
  }, [deck, input]);
  const shown = thumbs && thumbs.deck === deck ? thumbs : null;

  // Esc closes.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  const save = (blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const toBytes = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
    new Promise<Uint8Array>((res, rej) =>
      canvas.toBlob(
        (b) => (b ? b.arrayBuffer().then((buf) => res(new Uint8Array(buf))) : rej(new Error("encode failed"))),
        type,
        quality,
      ),
    );

  const downloadPdf = async () => {
    if (!deck) return;
    setBusy("pdf");
    try {
      const pages = [];
      for (let i = 0; i < deck.slides.length; i++) {
        const c = renderSlide(deck, i, input, SCALE);
        pages.push({ jpeg: await toBytes(c, "image/jpeg", 0.93), width: c.width, height: c.height });
      }
      // Page size in PDF points (1 pt = 1/72 in): 1080 px wide at 144 dpi.
      save(makePdf(pages, deck.W * 1.0, deck.H * 1.0), `${baseName}-carousel.pdf`);
      notify(`Saved ${baseName}-carousel.pdf · ${deck.slides.length} slides`);
    } catch {
      notify("Couldn't build the PDF", false);
    } finally {
      setBusy(null);
    }
  };

  const downloadZip = async () => {
    if (!deck) return;
    setBusy("zip");
    try {
      const files: Record<string, Uint8Array> = {};
      for (let i = 0; i < deck.slides.length; i++) {
        files[`${baseName}-${String(i + 1).padStart(2, "0")}.png`] = await toBytes(renderSlide(deck, i, input, SCALE), "image/png");
      }
      const zip = zipSync(files, { level: 0 }); // PNGs are already compressed
      save(new Blob([zip as Uint8Array<ArrayBuffer>], { type: "application/zip" }), `${baseName}-carousel.zip`);
      notify(`Saved ${baseName}-carousel.zip · ${deck.slides.length} PNGs`);
    } catch {
      notify("Couldn't build the zip", false);
    } finally {
      setBusy(null);
    }
  };

  const n = deck?.slides.length ?? 0;
  const px = deck ? `${deck.W * SCALE}×${deck.H * SCALE}` : "";

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-[color-mix(in_srgb,var(--ink)_75%,transparent)] p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Carousel export"
      onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <div className="card flex max-h-[calc(100dvh-32px)] w-[min(880px,100%)] flex-col overflow-hidden">
        <div className="flex flex-wrap items-center gap-4 border-b border-[var(--line)] px-5 py-4">
          <div>
            <p className="eyebrow">Carousel</p>
            <h2 className="mt-1 text-lg font-bold">
              {n ? `${n} slide${n === 1 ? "" : "s"}` : "Building slides…"}{" "}
              <span className="font-mono text-[13px] font-normal text-[var(--muted)]">{px}</span>
            </h2>
          </div>
          <div className="order-3 w-full sm:order-2 sm:ml-auto sm:w-[260px]">
            <Segmented<Ratio>
              ariaLabel="Slide shape"
              value={ratio}
              onChange={setRatio}
              options={[
                { value: "portrait", label: "Portrait 4:5", title: "1080×1350 · best for LinkedIn" },
                { value: "square", label: "Square 1:1", title: "1080×1080 · X and Instagram" },
              ]}
            />
          </div>
          <button type="button" className="btn btn-icon order-2 ml-auto sm:order-3 sm:ml-0" onClick={onClose} disabled={!!busy} aria-label="Close">
            ×
          </button>
        </div>

        <div className="scroll-thin graph-paper flex-1 overflow-x-auto overflow-y-hidden px-5 py-6">
          <ol className="flex gap-4">
            {shown?.urls.map((src, i) => (
              <li key={`${ratio}-${i}`} className="shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={src}
                  alt={`Slide ${i + 1}`}
                  className="block h-auto rounded-[8px] shadow-[0_4px_0_0_#000]"
                  style={{ width: ratio === "square" ? 230 : 210 }}
                />
                <p className="mt-2 text-center font-mono text-[11px] text-[var(--muted)]">
                  {i + 1} · lines {shown.deck.slides[i].from + 1}–{shown.deck.slides[i].to}
                </p>
              </li>
            ))}
          </ol>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-[var(--line)] px-5 py-4">
          <p className="mr-auto max-w-[24rem] text-[12.5px] leading-relaxed text-[var(--muted)]">
            Slides break at blank lines where they can and keep their line numbers. Upload the PDF to LinkedIn as a
            document; use the PNGs for X or Instagram.
          </p>
          <button type="button" className="btn" onClick={downloadZip} disabled={!deck || !!busy}>
            {busy === "zip" ? "Zipping…" : "PNGs (.zip)"}
          </button>
          <button type="button" className="btn btn-ac" onClick={downloadPdf} disabled={!deck || !!busy}>
            {busy === "pdf" ? "Building…" : "Download PDF"}
          </button>
        </div>
      </div>
    </div>
  );
}
