export interface PortfolioItem {
  id: string;
  imageUrl: string;
  title?: string;
  style?: string;
  placement?: string;
  /** The piece that fronts the artist's page. */
  featured?: boolean;
  cost?: number;
  durationHours?: number;
}

export interface PricingTier {
  label: string;
  price: string;
  deposit: string;
  hours: string;
  description: string;
}

export interface ArtistProfile {
  slug: string;
  /** Opaque internal artist/user id when known (never email/name). */
  id?: string;
  name: string;
  location: string;
  bio: string;
  styles: string[];
  instagram: string;
  portfolio: PortfolioItem[];
  pricing?: PricingTier[];
  availableDates?: string[];
}

export const ARTISTS: ArtistProfile[] = [
  {
    slug: "miguel",
    name: "Miguel",
    location: "Austin, TX",
    bio: "Specializing in realism tattooing with 7 years of experience. Every piece is drawn custom — no flash, no templates. I work closely with each client to bring their vision to life with precision and intent.",
    styles: ["Realism", "Portrait", "Black & Grey", "Color Realism", "Fine Detail"],
    instagram: "https://www.instagram.com/miguel_tattoos/",
    pricing: [
      {
        label: "Small",
        price: "$100",
        deposit: "$50",
        hours: "1–2 hours",
        description: "Simple symbols, words, dates, minimal designs, small fine line pieces",
      },
      {
        label: "Half Day",
        price: "$400–$600",
        deposit: "$100",
        hours: "3–5 hours",
        description: "Detailed forearm pieces, portraits, animals, medium geometric work",
      },
      {
        label: "Full Day",
        price: "$800–$1,000",
        deposit: "$100",
        hours: "6+ hours",
        description: "Full inner/outer arm, upper arm, large back pieces, chest pieces, full thigh pieces",
      },
      {
        label: "Full Sleeve",
        price: "$800–$1,000",
        deposit: "$100",
        hours: "4–5 full day sessions",
        description: "Discounts may be available — Miguel will discuss directly during your consultation.",
      },
    ],
    availableDates: ["2026-12-22", "2026-12-28", "2027-01-05", "2027-01-06"],
    portfolio: [
      {
        id: "p1",
        title: "Cross & lion",
        style: "Realism",
        placement: "Forearm",
        cost: 600,
        durationHours: 7,
        imageUrl: "/portfolio/MiguelTat1.JPEG",
      },
      {
        id: "p2",
        title: "Peonies & mandala",
        style: "Realism",
        placement: "Upper Arm",
        featured: true,
        cost: 1600,
        durationHours: 16,
        imageUrl: "/portfolio/MiguelTat2.JPEG",
      },
      {
        id: "p3",
        title: "Praying Mary, Familia",
        style: "Realism",
        placement: "Forearm",
        cost: 800,
        durationHours: 8,
        imageUrl: "/portfolio/MiguelTat3.JPEG",
      },
      {
        id: "p4",
        title: "Christ & blindfolded woman",
        style: "Realism",
        placement: "Chest",
        cost: 2000,
        durationHours: 16,
        imageUrl: "/portfolio/MiguelTat4.JPEG",
      },
      {
        id: "p5",
        title: "Christ, cross & Mary",
        style: "Realism",
        placement: "Chest",
        cost: 2000,
        durationHours: 16,
        imageUrl: "/portfolio/MiguelTat5.JPEG",
      },
      {
        id: "p6",
        title: "Samurai mask",
        style: "Realism",
        placement: "Forearm",
        cost: 1000,
        durationHours: 10,
        imageUrl: "/portfolio/MiguelTat6.JPEG",
      },
      {
        id: "p7",
        title: "Peony",
        style: "Realism",
        placement: "Shoulder",
        cost: 500,
        durationHours: 5,
        imageUrl: "/portfolio/MiguelTat7.JPEG",
      },
      {
        id: "p8",
        title: "Praying hands & rose",
        style: "Realism",
        placement: "Upper Arm",
        cost: 900,
        durationHours: 10,
        imageUrl: "/portfolio/8FinalVersion.JPEG",
      },
      {
        id: "p9",
        title: "Three cherubs",
        style: "Realism",
        cost: 800,
        durationHours: 8,
        imageUrl: "/portfolio/9FinalVersion.JPEG",
      },
    ],
  },
];

export function getArtist(slug: string): ArtistProfile | undefined {
  return ARTISTS.find((a) => a.slug === slug);
}
