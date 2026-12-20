import type { Metadata } from "next";
import Studio from "@/components/Studio";

export const metadata: Metadata = { title: "AlgoFrame: Studio" };

export default function StudioPage() {
  return <Studio />;
}
