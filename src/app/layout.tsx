import type { Metadata, Viewport } from "next";

// Self-hosted fonts (no requests to Google; Canvas can draw with them offline).
import "@fontsource-variable/bricolage-grotesque/opsz.css";
import "@fontsource/silkscreen/400.css";
import "@fontsource/silkscreen/700.css";
import "@fontsource-variable/jetbrains-mono/wght.css";
import "@fontsource-variable/jetbrains-mono/wght-italic.css";
import "@fontsource-variable/fira-code/index.css";
import "@fontsource-variable/source-code-pro/wght.css";
import "@fontsource-variable/source-code-pro/wght-italic.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/700.css";
import "@fontsource/ibm-plex-mono/400-italic.css";
import "@fontsource/space-mono/400.css";
import "@fontsource/space-mono/700.css";
import "@fontsource/space-mono/400-italic.css";
import "@fontsource/ubuntu-mono/400.css";
import "@fontsource/ubuntu-mono/700.css";
import "@fontsource/ubuntu-mono/400-italic.css";
import "@fontsource-variable/inconsolata/index.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "AlgoFrame · Make your code look Accepted",
  description:
    "Turn code into beautiful images for LinkedIn, X and blogs. Built for competitive programmers. Free, and your code never leaves your browser.",
};

export const viewport: Viewport = { themeColor: "#0b0a0f" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
