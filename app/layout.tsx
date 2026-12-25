import type { Metadata, Viewport } from "next";
import { ui } from "@/lib/fonts";
import { TINT_KEY } from "@/lib/project";
import "./globals.css";

const title = "Abracadiff: turn a code diff into a video";
const description =
  "Paste your code before and after, pick a theme, and export a smooth MP4 or GIF of one morphing into the other. Free, and it all runs in your browser.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title,
  description,
  applicationName: "Abracadiff",
  openGraph: { title, description, siteName: "Abracadiff", type: "website" },
  twitter: { card: "summary_large_image", title, description },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#100d0b",
};

/** Applies the last theme's tint before first paint, so reloads don't flash. */
const tint = `try{var t=JSON.parse(localStorage.getItem(${JSON.stringify(TINT_KEY)})),r=document.documentElement;if(t){r.dataset.mode=t[0];r.style.setProperty("--hue",t[1]);r.style.setProperty("--accent",t[2])}}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-mode="dark" className={ui.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: tint }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
