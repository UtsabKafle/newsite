import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Code Quest Studio — Visual Robotics & Logic IDE | Consica Labs",
  description:
    "Interactive block-coding studio for young learners. Snap movement, loop, and sensor blocks, inspect live Python/JS code, debug step-by-step, and design custom quests.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#0a0a0c",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        {/*lab:icons*/}
        <link rel="icon" href="../../assets/icons/favicon.svg" type="image/svg+xml" />
        <link rel="icon" href="../../assets/icons/favicon-32.png" type="image/png" sizes="32x32" />
        <link rel="apple-touch-icon" href="../../assets/icons/apple-touch-icon.png" />
        {/*/lab:icons*/}
        <link rel="stylesheet" href="../../shared/lab/css/fonts.css" />
        <script
          dangerouslySetInnerHTML={{
            __html:
              '(()=>{try{var s=localStorage.getItem("consica-theme")||localStorage.getItem("cq-theme");var t=s==="light"||s==="dark"?s:(window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark");document.documentElement.dataset.theme=t;}catch(e){}})();',
          }}
        />
      </head>
      <body className="antialiased">
        {children}
        {/*lab:home*/}
        <a className="tool-home" href="../index.html" aria-label="All tools">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M19 12H5M11 6l-6 6 6 6" />
          </svg>
          Tools
        </a>
        {/*/lab:home*/}
      </body>
    </html>
  );
}
