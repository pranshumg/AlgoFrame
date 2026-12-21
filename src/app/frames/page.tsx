import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import FrameGallery from "@/components/FrameGallery";

export const metadata: Metadata = pageMeta(
  "AlgoFrame: Frames for Your Code",
  "27 frames for your code: MacBook, iPhone, terminal, comic, polaroid, glass and more. Every frame works with every theme and scene.",
  "/frames",
);

export default function FramesPage() {
  return <FrameGallery />;
}
