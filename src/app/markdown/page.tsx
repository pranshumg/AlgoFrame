import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import MarkdownPage from "@/components/MarkdownPage";

export const metadata: Metadata = pageMeta(
  "AlgoFrame for Markdown",
  "Turn every code block in a README or blog post into a framed image. Drop in the .md file and get it back with the images in place.",
  "/markdown",
);

export default function Page() {
  return <MarkdownPage />;
}
