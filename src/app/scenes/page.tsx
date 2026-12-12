import type { Metadata } from "next";
import SceneGallery from "@/components/SceneGallery";

export const metadata: Metadata = { title: "Scenes · AlgoFrame" };

export default function ScenesPage() {
  return <SceneGallery />;
}
