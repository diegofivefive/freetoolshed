import type { Metadata } from "next";

const SITE_NAME = "Free Tool Shed";
const SITE_URL = "https://freetoolshed.com";

export function generateToolMetadata({
  name,
  description,
  slug,
  paidAlternative,
}: {
  name: string;
  description: string;
  slug: string;
  paidAlternative?: string;
}): Metadata {
  const shortTitle = `Free ${name} Online — No Sign Up`;
  const brandedTitle = `${shortTitle} | ${SITE_NAME}`;
  const metaDescription = paidAlternative
    ? `${description} A free alternative to ${paidAlternative}. No sign up required.`
    : `${description} No sign up required.`;

  return {
    title: shortTitle,
    description: metaDescription,
    openGraph: {
      title: brandedTitle,
      description: metaDescription,
      url: `${SITE_URL}/tools/${slug}`,
      siteName: SITE_NAME,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: brandedTitle,
      description: metaDescription,
    },
    alternates: {
      canonical: `${SITE_URL}/tools/${slug}`,
    },
  };
}

export function generateToolJsonLd({
  name,
  description,
  slug,
}: {
  name: string;
  description: string;
  slug: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: `Free ${name}`,
    description,
    url: `${SITE_URL}/tools/${slug}`,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Web",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
  };
}

export function generateHowToJsonLd({
  name,
  slug,
  steps,
}: {
  name: string;
  slug: string;
  steps: { title: string; desc: string }[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name,
    url: `${SITE_URL}/tools/${slug}`,
    step: steps.map((s, i) => ({
      "@type": "HowToStep",
      position: i + 1,
      name: s.title,
      text: s.desc,
    })),
  };
}

export function generatePageMetadata({
  title,
  description,
  path,
}: {
  title: string;
  description: string;
  path: string;
}): Metadata {
  return {
    title,
    description,
    openGraph: {
      title: `${title} | ${SITE_NAME}`,
      description,
      url: `${SITE_URL}${path}`,
      siteName: SITE_NAME,
      type: "website",
    },
    alternates: {
      canonical: `${SITE_URL}${path}`,
    },
  };
}

/** Metadata for a page in the /simulators section (no paid-alternative wording). */
export function generateSimulatorMetadata({
  name,
  description,
  slug,
}: {
  name: string;
  description: string;
  slug: string;
}): Metadata {
  const shortTitle = `${name} — Free Online Simulator`;
  const brandedTitle = `${shortTitle} | ${SITE_NAME}`;
  const url = `${SITE_URL}/simulators/${slug}`;
  const metaDescription = `${description} Free, runs in your browser, no sign up.`;

  return {
    title: shortTitle,
    description: metaDescription,
    openGraph: {
      title: brandedTitle,
      description: metaDescription,
      url,
      siteName: SITE_NAME,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: brandedTitle,
      description: metaDescription,
    },
    alternates: {
      canonical: url,
    },
  };
}

export function generateSimulatorJsonLd({
  name,
  description,
  slug,
}: {
  name: string;
  description: string;
  slug: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name,
    description,
    url: `${SITE_URL}/simulators/${slug}`,
    applicationCategory: "EducationalApplication",
    operatingSystem: "Web",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
  };
}

/** Metadata for a page in the /adventures section. */
export function generateAdventureMetadata({
  name,
  description,
  slug,
}: {
  name: string;
  description: string;
  slug: string;
}): Metadata {
  const shortTitle = `${name} — Route Map and Day-by-Day Plan`;
  const brandedTitle = `${shortTitle} | ${SITE_NAME}`;
  const url = `${SITE_URL}/adventures/${slug}`;
  const metaDescription = `${description} Free GPX downloads.`;

  return {
    title: shortTitle,
    description: metaDescription,
    openGraph: {
      title: brandedTitle,
      description: metaDescription,
      url,
      siteName: SITE_NAME,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: brandedTitle,
      description: metaDescription,
    },
    alternates: {
      canonical: url,
    },
  };
}

/** TouristTrip structured data for an adventure page. */
export function generateAdventureJsonLd({
  name,
  description,
  slug,
  touristType,
  itinerary,
}: {
  name: string;
  description: string;
  slug: string;
  touristType: string;
  /** Ordered stops, e.g. the signature road in each state. */
  itinerary: { name: string; description?: string }[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "TouristTrip",
    name,
    description,
    url: `${SITE_URL}/adventures/${slug}`,
    touristType,
    isAccessibleForFree: true,
    itinerary: {
      "@type": "ItemList",
      numberOfItems: itinerary.length,
      itemListElement: itinerary.map((stop, index) => ({
        "@type": "ListItem",
        position: index + 1,
        item: { "@type": "TouristAttraction", name: stop.name, description: stop.description },
      })),
    },
  };
}
