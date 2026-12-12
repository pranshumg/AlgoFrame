import type { Metadata } from "next";
import FrameGallery from "@/components/FrameGallery";

export const metadata: Metadata = { title: "Frames · AlgoFrame" };

export default function FramesPage() {
  return <FrameGallery />;
}
