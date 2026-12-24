import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import VscodePage from "@/components/landing/VscodePage";

export const metadata: Metadata = pageMeta(
  "AlgoFrame for VS Code",
  "Select your code, right-click and open it in AlgoFrame, ready to share as an image or video. Free, and your code is never uploaded.",
  "/vscode",
);

export default function Page() {
  return <VscodePage />;
}
