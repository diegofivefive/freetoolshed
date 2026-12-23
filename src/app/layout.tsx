import type { Metadata } from "next";
import { Gabarito, Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SiteNav } from "@/components/layout/site-nav";
import { SiteFooter } from "@/components/layout/site-footer";
import { generateOrganizationJsonLd, generateWebSiteJsonLd } from "@/lib/author";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const gabarito = Gabarito({
  variable: "--font-gabarito",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Free Tool Shed — Free Online Tools, No Sign Up Required",
    template: "%s | Free Tool Shed",
  },
  description:
    "Free online tools that replace paid software. No sign up, no ads, no uploads. Just open a tool and use it.",
  metadataBase: new URL("https://freetoolshed.com"),
  openGraph: {
    siteName: "Free Tool Shed",
    type: "website",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Free Tool Shed — Free Online Tools",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
  },
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
    other: {
      "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION ?? "",
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${gabarito.variable} h-full`}
    >
      <head>
        {/*
          The Cloudflare build (wrangler/esbuild with keepNames) inserts
          __name(fn, "name") calls into functions, including the next-themes
          function that is turned into an inline <script>. Browsers have no
          __name helper, so that script threw and the theme was applied late.
          This no-op stand-in must run before any such inline script.
        */}
        <script
          dangerouslySetInnerHTML={{
            __html: "window.__name=window.__name||function(f){return f};",
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(generateOrganizationJsonLd()) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(generateWebSiteJsonLd()) }}
        />
      </head>
      <body className="flex min-h-full flex-col antialiased">
        <a
          href="#main"
          className="sr-only z-[60] rounded-lg bg-marigold px-4 py-2 font-medium text-marigold-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to content
        </a>
        <ThemeProvider>
          <TooltipProvider>
            <SiteNav />
            <div id="main" className="flex flex-1 flex-col">{children}</div>
            <SiteFooter />
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
