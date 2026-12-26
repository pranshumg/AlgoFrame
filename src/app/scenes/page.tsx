import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import SceneGallery from "@/components/SceneGallery";

export const metadata: Metadata = pageMeta(
  "AlgoFrame: Live Backgrounds",
  "36 animated scenes and 12 desktop-style wallpapers for your code images. They loop seamlessly in GIF and MP4 exports.",
  "/scenes",
);

export default function ScenesPage() {
  return <SceneGallery />;
}
