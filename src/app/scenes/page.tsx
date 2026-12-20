import type { Metadata } from "next";
import SceneGallery from "@/components/SceneGallery";

export const metadata: Metadata = { title: "AlgoFrame: Live Scenes" };

export default function ScenesPage() {
  return <SceneGallery />;
}
