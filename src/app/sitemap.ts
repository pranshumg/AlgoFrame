import type { MetadataRoute } from "next";

const SITE = "https://algoframe.pranshumg.dev";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE}/studio`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE}/scenes`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE}/markdown`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE}/vscode`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE}/frames`, changeFrequency: "monthly", priority: 0.7 },
  ];
}
