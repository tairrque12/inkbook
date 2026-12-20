import type { ArtistProfile } from "./mock-artists";
import { CANONICAL_ORIGIN } from "./seo";

export type JsonLd = Record<string, unknown> | Record<string, unknown>[];

export type FaqItem = {
  question: string;
  answer: string;
};

/** FAQ copy shared by /tattoo-booking-software page + FAQPage JSON-LD. */
export const TATTOO_BOOKING_SOFTWARE_FAQS: FaqItem[] = [
  {
    question: "Is InkBook free for tattoo artists?",
    answer:
      "Yes. InkBook’s free plan includes a hosted booking page on ink-book.com, a consultation request form, an availability calendar, and email notifications. You can upgrade later if you want to take deposits through InkBook.",
  },
  {
    question: "Do clients pay or leave a deposit when they request a booking?",
    answer:
      "No. Clients submit a booking request with scope, preferred dates, and reference photos. There is no payment until you approve the request. Deposits are only collected when you enable that workflow.",
  },
  {
    question: "How long does setup take?",
    answer:
      "About six quick steps: create your account, set availability, add pricing, upload portfolio work, finish your profile, and share your ink-book.com link.",
  },
  {
    question: "Do clients need an InkBook account?",
    answer:
      "No. Clients book from your public page without creating an account or installing an app.",
  },
  {
    question: "How do artists update open dates?",
    answer:
      "From your artist dashboard you edit the live calendar. Clients see the same open dates on your public booking page, including a synced multi-month view or flexible-date requests.",
  },
];

/**
 * Serialize JSON-LD for embedding in <script type="application/ld+json">.
 * Escapes `<` as `\u003c` so a malicious string cannot break out of the script tag.
 */
export function serializeJsonLd(data: JsonLd): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

function organizationNode() {
  return {
    "@type": "Organization",
    name: "InkBook",
    url: `${CANONICAL_ORIGIN}/`,
    description:
      "Hosted booking pages for tattoo artists — replace Instagram DMs with a dark-gallery booking link.",
  };
}

function softwareApplicationNode() {
  return {
    "@type": "SoftwareApplication",
    name: "InkBook",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: `${CANONICAL_ORIGIN}/`,
    description:
      "Free tattoo booking software: a dark-gallery booking page with live open dates, transparent session pricing, and client briefs — no DMs required.",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
  };
}

export function buildHomepageJsonLd(): JsonLd {
  return {
    "@context": "https://schema.org",
    "@graph": [softwareApplicationNode(), organizationNode()],
  };
}

export function buildTattooBookingSoftwareJsonLd(
  faqs: FaqItem[] = TATTOO_BOOKING_SOFTWARE_FAQS
): JsonLd {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        ...softwareApplicationNode(),
        url: `${CANONICAL_ORIGIN}/tattoo-booking-software`,
      },
      organizationNode(),
      {
        "@type": "FAQPage",
        mainEntity: faqs.map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: faq.answer,
          },
        })),
      },
    ],
  };
}

function absoluteImageUrl(src: string): string | undefined {
  const trimmed = src.trim();
  if (!trimmed) return undefined;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("/")) return `${CANONICAL_ORIGIN}${trimmed}`;
  return undefined;
}

/**
 * LocalBusiness / Person + ImageGallery for a public artist profile.
 * Omits optional fields when missing.
 */
export function buildArtistProfileJsonLd(artist: ArtistProfile): JsonLd {
  const pageUrl = `${CANONICAL_ORIGIN}/${artist.slug}`;
  const images = (artist.portfolio ?? [])
    .map((item) => absoluteImageUrl(item.imageUrl ?? ""))
    .filter((url): url is string => Boolean(url));

  const person: Record<string, unknown> = {
    "@type": ["LocalBusiness", "Person"],
    "@id": `${pageUrl}#artist`,
    name: artist.name,
    url: pageUrl,
  };

  if (artist.location?.trim()) {
    person.address = {
      "@type": "PostalAddress",
      addressLocality: artist.location.trim(),
    };
  }
  if (artist.bio?.trim()) {
    person.description = artist.bio.trim();
  }
  if (artist.instagram?.trim()) {
    person.sameAs = [artist.instagram.trim()];
  }
  if (images[0]) {
    person.image = images[0];
  }

  const graph: Record<string, unknown>[] = [person];

  if (images.length > 0) {
    graph.push({
      "@type": "ImageGallery",
      "@id": `${pageUrl}#gallery`,
      name: `${artist.name} tattoo portfolio`,
      url: pageUrl,
      associatedMedia: images.map((url) => ({
        "@type": "ImageObject",
        contentUrl: url,
      })),
    });
  }

  return {
    "@context": "https://schema.org",
    "@graph": graph,
  };
}
