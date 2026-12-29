import type { Metadata, Viewport } from "next";
import "@fontsource/cormorant-garamond/400.css";
import "@fontsource/cormorant-garamond/400-italic.css";
import "@fontsource/jost/300.css";
import "@fontsource/jost/400.css";
import "./globals.css";
import { weddingConfig } from "@/components/wedding/config/weddingConfig";
import { coupleTitle } from "@/components/wedding/utils/links";

export const metadata: Metadata = {
  title: `${coupleTitle(weddingConfig)} — Wedding Invitation`,
  description: `${weddingConfig.messages.invitation}. ${weddingConfig.event.date}, ${weddingConfig.event.venue}.`,
};
export const viewport: Viewport = { themeColor: "#160a10", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <noscript>
          <p style={{ position: "fixed", inset: 0, zIndex: 99, margin: 0, padding: "3rem 1.5rem", background: "#160a10", textAlign: "center" }}>
            {coupleTitle(weddingConfig)} — {weddingConfig.event.date}, {weddingConfig.event.time}. {weddingConfig.event.venue}, {weddingConfig.event.address}.
          </p>
        </noscript>
      </body>
    </html>
  );
}
