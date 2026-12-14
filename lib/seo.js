import { artist, contact, social } from "./content";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://singer-portfolio.pages.dev"
).replace(/\/+$/, "");

export const BRAND_LOGO_PATH = "/brand-logo.png";

export function getBrandLogoUrl(siteUrl = SITE_URL) {
  const normalizedBase = siteUrl.replace(/\/+$/, "");
  return `${normalizedBase}${BRAND_LOGO_PATH}`;
}

export function getSiteStructuredData(siteUrl = SITE_URL) {
  const normalizedBase = siteUrl.replace(/\/+$/, "");
  const pageUrl = `${normalizedBase}/`;
  const logoUrl = getBrandLogoUrl(normalizedBase);
  const sameAs = [social.instagram.url, social.youtube.url].filter(Boolean);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${normalizedBase}/#organization`,
        name: artist.name,
        url: pageUrl,
        logo: {
          "@type": "ImageObject",
          url: logoUrl,
          width: 512,
          height: 512,
        },
        image: logoUrl,
        telephone: contact.phone,
        email: contact.email,
        sameAs,
      },
      {
        "@type": "Person",
        "@id": `${normalizedBase}/#person`,
        name: artist.name,
        url: pageUrl,
        image: logoUrl,
        logo: logoUrl,
        jobTitle: "Classical, Garba & Devotional Singer",
        description: `${artist.name} performs classical, devotional, Gujarati Garba and Bollywood songs live across Mumbai and Gujarat for weddings, Navratri nights, bhajan sandhyas and stage shows.`,
        homeLocation: {
          "@type": "Place",
          name: artist.city,
        },
        sameAs,
      },
      {
        "@type": "WebSite",
        "@id": `${normalizedBase}/#website`,
        url: pageUrl,
        name: artist.name,
        publisher: {
          "@id": `${normalizedBase}/#organization`,
        },
      },
    ],
  };
}

export function serializeJsonLd(data) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
