import type { Metadata } from "next";
import FrameGallery from "@/components/FrameGallery";

export const metadata: Metadata = { title: "AlgoFrame: Frames for Your Code" };

export default function FramesPage() {
  return <FrameGallery />;
}
