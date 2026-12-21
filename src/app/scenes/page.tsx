import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import SceneGallery from "@/components/SceneGallery";

export const metadata: Metadata = pageMeta(
  "AlgoFrame: Live Scenes",
  "36 animated backgrounds drawn in code, from black holes to campfires. They loop seamlessly in GIF and MP4 exports.",
  "/scenes",
);

export default function ScenesPage() {
  return <SceneGallery />;
}
