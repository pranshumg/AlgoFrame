import type { Metadata } from "next";

// Shared link-preview metadata for the sub-pages. Setting openGraph on a page replaces the
// root one, so the share image has to be named again here or the preview loses its picture.
const IMAGE = {
  url: "/opengraph-image.jpg",
  width: 1200,
  height: 630,
  alt: "AlgoFrame: turn your code into beautiful images. A binary search solution shown in a laptop frame on a synthwave sunset scene.",
};

export function pageMeta(title: string, description: string, path: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: "AlgoFrame", url: path, title, description, images: [IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [IMAGE] },
  };
}

/** The VS Code extension (its code is in extensions/vscode). */
export const VSCODE_URL = "https://marketplace.visualstudio.com/items?itemName=pranshumg.algoframe";
