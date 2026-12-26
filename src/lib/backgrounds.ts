/** Everything that moves behind the code, as one list: the scenes and the wallpapers. */

import { paintScene, prepareScene, readyScene, sceneDataUrl, SCENES, type SceneId } from "./scenes";
import { paintWallpaper, readyWallpaper, wallpaperDataUrl, WALLPAPERS, type WallpaperId } from "./wallpapers";

export type Moving = ({ kind: "scene"; id: SceneId } | { kind: "wallpaper"; id: WallpaperId }) & { label: string };

export const MOVING: Record<"scene" | "wallpaper", Moving[]> = {
  scene: SCENES.map(({ id, label }) => ({ kind: "scene", id, label })),
  wallpaper: WALLPAPERS.map(({ id, label }) => ({ kind: "wallpaper", id, label })),
};

export function paintMoving(ctx: CanvasRenderingContext2D, b: Moving, W: number, H: number, opts: { time?: number; loop?: number } = {}) {
  if (b.kind === "scene") paintScene(ctx, b.id, W, H, opts);
  else paintWallpaper(ctx, b.id, W, H, opts);
}

/** The still picture as a PNG data URL, once it can be drawn without holding up the page. */
export async function movingPicture(b: Moving, W: number, H: number, k: number): Promise<string> {
  await (b.kind === "scene" ? readyScene(b.id) : readyWallpaper(b.id));
  return b.kind === "scene" ? sceneDataUrl(b.id, W, H, k) : wallpaperDataUrl(b.id, W, H, k);
}

/** Gets one ready ahead of time, so switching to it is instant. */
export function prepareMoving(b: Moving, W: number, H: number, k: number): Promise<void> {
  return b.kind === "scene" ? prepareScene(b.id, W, H, k) : readyWallpaper(b.id);
}
