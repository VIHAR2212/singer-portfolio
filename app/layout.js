import "./globals.css";
import { artist } from "@/lib/content";
import {
  SITE_URL,
  getBrandLogoUrl,
  getSiteStructuredData,
  serializeJsonLd,
} from "@/lib/seo";

const brandLogoUrl = getBrandLogoUrl(SITE_URL);
const structuredDataJson = serializeJsonLd(getSiteStructuredData(SITE_URL));

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: `${artist.name} | Singer | Live Shows and Bookings`,
  description: `${artist.name} performs classical, devotional, Gujarati Garba and Bollywood songs live. Book her for weddings, Navratri nights, bhajan sandhyas and stage shows.`,
  icons: {
    icon: [
      { url: "/favicon-48x48.png", sizes: "48x48", type: "image/png" },
      { url: "/favicon-96x96.png", sizes: "96x96", type: "image/png" },
      { url: "/favicon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
    shortcut: "/favicon-48x48.png",
  },
  manifest: "/site.webmanifest",
  openGraph: {
    title: `${artist.name} | Live Singer`,
    description: "Classical, devotional, Garba and Bollywood. Book a live show.",
    type: "website",
    url: `${SITE_URL}/`,
    siteName: artist.name,
    images: [
      {
        url: brandLogoUrl,
        width: 512,
        height: 512,
        alt: `${artist.name} Official Logo`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${artist.name} | Live Singer`,
    description: "Classical, devotional, Garba and Bollywood. Book a live show.",
    images: [brandLogoUrl],
  },
};

export const viewport = { 
  themeColor: "#0b0705",
  viewportFit: "cover"
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400&family=Noto+Serif+Devanagari:wght@400&family=Noto+Serif+Gujarati:wght@400&family=Outfit:wght@300;400;500;600&display=swap"
          rel="stylesheet"
        />
        <link rel="preload" as="image" href="/sonal-hero-portrait.webp" type="image/webp" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: structuredDataJson }}
        />
      </head>
      <body>
        <div className="grain" aria-hidden="true" />
        {children}
      </body>
    </html>
  );
}
