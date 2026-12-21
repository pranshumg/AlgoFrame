import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import Studio from "@/components/Studio";

export const metadata: Metadata = pageMeta(
  "AlgoFrame: Studio",
  "Paste your code, pick a frame, theme and live scene, and export PNG, SVG, GIF or MP4. Free, in your browser.",
  "/studio",
);

export default function StudioPage() {
  return <Studio />;
}
