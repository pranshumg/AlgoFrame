// Turns the Highlights settings into renderer inputs
// (line marks, dimmed lines, notes).

import type { LineMark, Note } from "./render";
import type { Highlight } from "./store";

/** "3-5, 8" -> 1-based [start, end] ranges, clamped to the file. */
export function parseLines(spec: string, max: number): [number, number][] {
  const out: [number, number][] = [];
  for (const part of spec.replace(/\s*[-–—:]\s*/g, "-").split(/[,\s]+/).filter(Boolean)) {
    const m = /^(\d+)(?:\s*[-–:]\s*(\d+))?$/.exec(part);
    if (!m) continue;
    let a = Number(m[1]);
    let b = m[2] ? Number(m[2]) : a;
    if (a > b) [a, b] = [b, a];
    a = Math.max(1, a);
    b = Math.min(max, b);
    if (a <= b) out.push([a, b]);
  }
  return out;
}

/** Highlight bands, dimming and side notes for image mode. */
export function highlightInputs(highlights: Highlight[], dimOthers: boolean, lineCount: number) {
  const marks: (LineMark | null)[] = new Array(lineCount).fill(null);
  const notes: Note[] = [];
  let any = false;
  for (const h of highlights) {
    const ranges = parseLines(h.lines, lineCount);
    if (!ranges.length) continue;
    any = true;
    for (const [a, b] of ranges) for (let i = a; i <= b; i++) marks[i - 1] = { kind: "hl", color: h.color };
    if (h.note.trim()) notes.push({ start: ranges[0][0], end: ranges[0][1], text: h.note, color: h.color });
  }
  if (!any) return {};
  return {
    marks,
    dim: dimOthers ? marks.map((m) => !m) : undefined,
    notes: notes.length ? notes : undefined,
  };
}

/** The start of the code, for small previews. */
export function firstLines(code: string, n: number): string {
  return code.replace(/^\n+/, "").split("\n").slice(0, n).join("\n");
}
