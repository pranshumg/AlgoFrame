import type { Metadata, Viewport } from "next";

// Self-hosted fonts (no requests to Google; Canvas can draw with them offline).
import "@fontsource-variable/bricolage-grotesque/opsz.css";
import "@fontsource/silkscreen/400.css";
import "@fontsource/silkscreen/700.css";
import "@fontsource-variable/jetbrains-mono/wght.css";
import "@fontsource-variable/jetbrains-mono/wght-italic.css";
import "@fontsource-variable/fira-code/index.css";
import "@fontsource-variable/cascadia-code/wght.css";
import "@fontsource-variable/cascadia-code/wght-italic.css";
import "@fontsource-variable/geist-mono/wght.css";
import "@fontsource-variable/geist-mono/wght-italic.css";
import "@fontsource-variable/victor-mono/wght.css";
import "@fontsource-variable/victor-mono/wght-italic.css";
import "@fontsource-variable/source-code-pro/wght.css";
import "@fontsource-variable/source-code-pro/wght-italic.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-mono/700.css";
import "@fontsource/ibm-plex-mono/500-italic.css";
import "@fontsource/space-mono/400.css";
import "@fontsource/space-mono/700.css";
import "@fontsource/space-mono/400-italic.css";
import "@fontsource/ubuntu-mono/400.css";
import "@fontsource/ubuntu-mono/700.css";
import "@fontsource/ubuntu-mono/400-italic.css";
import "@fontsource-variable/inconsolata/index.css";
import "./globals.css";
import OffscreenPause from "@/components/OffscreenPause";

export const metadata: Metadata = {
  metadataBase: new URL("https://algoframe.pranshumg.dev"),
  title: "AlgoFrame: Turn Your Code into Beautiful Images",
  description:
    "Turn code into beautiful images for LinkedIn, X and blogs. Built for competitive programmers. Free, and your code never leaves your browser.",
  openGraph: {
    type: "website",
    url: "https://algoframe.pranshumg.dev",
    siteName: "AlgoFrame",
    title: "AlgoFrame: Turn Your Code into Beautiful Images",
    description: "Turn code into beautiful images for LinkedIn, X and blogs. Built for competitive programmers.",
  },
  twitter: { card: "summary_large_image", title: "AlgoFrame: Turn Your Code into Beautiful Images" },
};

export const viewport: Viewport = { themeColor: "#0b0a0f" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" data-theme="dark" suppressHydrationWarning>
      <head>
        <script
          // apply the saved light/dark choice before the page is drawn (no flash)
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("af-theme");if(t==="system")t=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}(function(d){if(!d.hidden)return;var h=d.documentElement,s=function(){if(!d.hidden)h.removeAttribute("data-wait")};h.setAttribute("data-wait","");d.addEventListener("visibilitychange",s);d.addEventListener("prerenderingchange",s)})(document)`,
          }}
        />
        {/* without scripts nothing can scroll into view, so show everything */}
        <noscript>
          <style>{`.reveal{opacity:1!important;transform:none!important;filter:none!important}`}</style>
        </noscript>
        {/* Vercel Web Analytics: page views only, no cookies. Added only to builds on Vercel,
            so local runs don't request a script that doesn't exist there. */}
        {process.env.VERCEL === "1" && (
          <>
            <script
              dangerouslySetInnerHTML={{
                __html: `window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};`,
              }}
            />
            <script defer src="/_vercel/insights/script.js" />
          </>
        )}
      </head>
      <body>
        {children}
        <OffscreenPause />
      </body>
    </html>
  );
}
