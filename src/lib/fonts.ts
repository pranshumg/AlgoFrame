"use client";

import { fontFamilyName } from "./options";

const loaded = new Set<string>();
let uiFonts: Promise<unknown> | null = null;

/** Fonts used by window titles, watermarks, notes and problem cards. Loaded once. */
function ensureUiFonts() {
  uiFonts ??= Promise.all([
    document.fonts.load(`500 13px "Bricolage Grotesque Variable"`),
    document.fonts.load(`700 18px "Bricolage Grotesque Variable"`),
    document.fonts.load(`800 12px "JetBrains Mono Variable"`),
    document.fonts.load(`400 13px "Silkscreen"`), // the 8-bit frame's title
  ]).catch(() => undefined);
  return uiFonts;
}

/** Wait until the code font (regular, bold, italic) is ready, so Canvas draws with it.
 *  Returns true when it loaded a new font (cached text widths are then stale). */
export async function ensureFont(fontId: string): Promise<boolean> {
  await ensureUiFonts();
  const fam = fontFamilyName(fontId);
  if (!fam || loaded.has(fam)) return false;
  try {
    await Promise.all([
      document.fonts.load(`400 16px "${fam}"`),
      document.fonts.load(`700 16px "${fam}"`),
      document.fonts.load(`italic 400 16px "${fam}"`),
    ]);
  } catch {
    // Font failed to load (offline, blocked): Canvas falls back to the system monospace.
  }
  loaded.add(fam);
  return true;
}
