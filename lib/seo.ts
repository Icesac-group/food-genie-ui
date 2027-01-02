// Central SEO configuration for FoodGenie (foodgeniemeals.ca).
//
// Prelaunch: while PRELAUNCH_MODE=true (same flag as the prelaunch gating
// PR), every page is noindex and robots.txt disallows crawling, so the
// gated main site cannot be indexed before launch. Launch day is still a
// single switch: PRELAUNCH_MODE=false + redeploy flips robots, sitemap and
// page metadata to indexable. Nothing here weakens the gating itself.

export const SITE_NAME = "FoodGenie";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://www.foodgeniemeals.ca"
).replace(/\/$/, "");

export const SITE_DESCRIPTION =
  "Home-style Nigerian meals delivered weekly in Toronto. Jollof rice, egusi soup, ewedu, okpa, beans and yam and more, cooked fresh twice a week for busy professionals. Launching this spring, join the waitlist.";

export const SITE_KEYWORDS = [
  "Nigerian food Toronto",
  "Nigerian meals delivery Toronto",
  "Nigerian meal prep Toronto",
  "jollof rice Toronto delivery",
  "egusi soup Toronto",
  "ewedu Toronto",
  "okpa Toronto",
  "African food delivery GTA",
  "weekly Nigerian meals",
  "FoodGenie",
];

export const OG_IMAGE = "/images/assets/home-hero.jpg";

export function isPrelaunch(): boolean {
  return process.env.PRELAUNCH_MODE === "true";
}

export interface PageSeo {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
}

/** Build Next.js Metadata for a public page, honouring prelaunch noindex. */
export function pageMetadata({ title, description, path, keywords }: PageSeo) {
  const url = `${SITE_URL}${path}`;
  const prelaunch = isPrelaunch();
  return {
    title,
    description,
    keywords: keywords ?? SITE_KEYWORDS,
    alternates: { canonical: url },
    robots: prelaunch
      ? { index: false, follow: false }
      : {
          index: true,
          follow: true,
          googleBot: { index: true, follow: true, "max-image-preview": "large" as const },
        },
    openGraph: {
      type: "website" as const,
      siteName: SITE_NAME,
      locale: "en_CA",
      title: `${title} | ${SITE_NAME}`,
      description,
      url,
      images: [{ url: OG_IMAGE, alt: "FoodGenie home-style Nigerian meals in Toronto" }],
    },
    twitter: {
      card: "summary_large_image" as const,
      title: `${title} | ${SITE_NAME}`,
      description,
      images: [OG_IMAGE],
    },
  };
}

/** Public, indexable routes (launch mode). Keep in sync with the sitemap. */
export const PUBLIC_ROUTES: { path: string; priority: number; changeFrequency: "daily" | "weekly" | "monthly" }[] = [
  { path: "/home", priority: 1, changeFrequency: "weekly" },
  { path: "/meals", priority: 0.9, changeFrequency: "weekly" },
  { path: "/weekly-menu", priority: 0.9, changeFrequency: "weekly" },
  { path: "/subscribe", priority: 0.8, changeFrequency: "monthly" },
  { path: "/how-it-works", priority: 0.8, changeFrequency: "monthly" },
  { path: "/about-us", priority: 0.7, changeFrequency: "monthly" },
  { path: "/faqs", priority: 0.7, changeFrequency: "monthly" },
  { path: "/contact", priority: 0.5, changeFrequency: "monthly" },
  { path: "/careers", priority: 0.3, changeFrequency: "monthly" },
  { path: "/privacy", priority: 0.2, changeFrequency: "monthly" },
  { path: "/terms", priority: 0.2, changeFrequency: "monthly" },
  { path: "/cookies", priority: 0.2, changeFrequency: "monthly" },
  { path: "/refund", priority: 0.2, changeFrequency: "monthly" },
];

/** Paths crawlers must never index, launch or not. */
export const DISALLOWED_PATHS = [
  "/admin",
  "/account",
  "/login",
  "/signup",
  "/order-confirmation",
  "/api",
];

// --- JSON-LD structured data -------------------------------------------------
// Only facts FoodGenie can stand behind: no street address, phone, ratings
// or prices are asserted until they are real and confirmed.

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url: SITE_URL,
    logo: `${SITE_URL}/images/assets/logo.png`,
    email: "order@foodgeniemeals.ca",
    sameAs: ["https://www.instagram.com/thefoodgenie.ca"],
  };
}

export function restaurantJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    name: SITE_NAME,
    url: SITE_URL,
    description: SITE_DESCRIPTION,
    servesCuisine: ["Nigerian", "West African"],
    priceRange: "$$",
    email: "order@foodgeniemeals.ca",
    areaServed: [
      { "@type": "City", name: "Toronto" },
      { "@type": "AdministrativeArea", name: "Greater Toronto Area" },
    ],
    hasMenu: `${SITE_URL}/weekly-menu`,
    acceptsReservations: false,
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: SITE_URL,
    inLanguage: "en-CA",
  };
}

const CORE_DISHES = [
  "Party Jollof Rice with Grilled Chicken",
  "Egusi Soup with Pounded Yam",
  "Ewedu Soup",
  "Okpa",
  "Beans and Yam",
  "Bitterleaf Soup",
  "Efo Riro",
  "Ofada Rice and Ayamase",
  "Moi Moi",
  "Goat Meat Pepper Soup",
];

export function menuJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Menu",
    name: "FoodGenie Weekly Menu",
    url: `${SITE_URL}/weekly-menu`,
    hasMenuSection: {
      "@type": "MenuSection",
      name: "Home-style Nigerian meals",
      hasMenuItem: CORE_DISHES.map((name) => ({ "@type": "MenuItem", name })),
    },
  };
}

export const FAQ_ITEMS = [
  {
    q: "What is FoodGenie?",
    a: "FoodGenie delivers home-style Nigerian meals weekly in Toronto, cooked fresh twice a week for busy professionals who miss food from home.",
  },
  {
    q: "When does FoodGenie launch?",
    a: "FoodGenie is launching this spring in Toronto. Join the waitlist to get early access when ordering opens.",
  },
  {
    q: "How does the weekly meal plan work?",
    a: "Choose 3, 5 or 8 meals per week from the published weekly menu before the Thursday 11:59pm Toronto cutoff. Deliveries arrive Monday and Thursday, split by default or all on one day if you prefer.",
  },
  {
    q: "Which Nigerian dishes are on the menu?",
    a: "Dishes rotate weekly and include party jollof rice, egusi soup, ewedu, okpa, beans and yam, bitterleaf soup, efo riro, ofada rice and moi moi.",
  },
  {
    q: "Can I skip, pause or cancel my subscription?",
    a: "Yes. Skip a week, pause or cancel anytime before the Thursday cutoff, with no lock-in.",
  },
];

export function faqJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ_ITEMS.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  };
}

export function siteJsonLd() {
  return [organizationJsonLd(), restaurantJsonLd(), websiteJsonLd(), menuJsonLd()];
}
