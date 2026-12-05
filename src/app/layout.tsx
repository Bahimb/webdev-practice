import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist, Geist_Mono, IBM_Plex_Sans_Arabic } from "next/font/google";
import { TopBar } from "@/components/top-bar";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";
import "./globals.css";

const body = Geist({ variable: "--nf-body", subsets: ["latin"] });
const display = Bricolage_Grotesque({ variable: "--nf-display", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--nf-mono", subsets: ["latin"] });
const arabic = IBM_Plex_Sans_Arabic({ variable: "--nf-arabic", subsets: ["arabic"], weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
  description: SITE_TAGLINE,
};

export const viewport: Viewport = { themeColor: "#f6f4ef" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${body.variable} ${display.variable} ${mono.variable} ${arabic.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans text-[15px]">
        <TopBar />
        <main className="flex-1 w-full">{children}</main>
      </body>
    </html>
  );
}
