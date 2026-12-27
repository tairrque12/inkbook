import { describe, expect, it } from "vitest";
import type { ArtistProfile } from "./mock-artists";
import { CANONICAL_ORIGIN } from "./seo";
import {
  buildDirectoryJsonLd,
  buildArtistProfileJsonLd,
  buildHomepageJsonLd,
  buildTattooBookingSoftwareJsonLd,
  serializeJsonLd,
  TATTOO_BOOKING_SOFTWARE_FAQS,
} from "./structured-data";

describe("serializeJsonLd", () => {
  it("escapes < as \\u003c to prevent script breakout", () => {
    const html = serializeJsonLd({
      name: "</script><script>alert(1)</script>",
    });
    expect(html).toContain("\\u003c");
    expect(html).not.toContain("</script>");
    expect(JSON.parse(html)).toEqual({
      name: "</script><script>alert(1)</script>",
    });
  });
});

describe("homepage + landing JSON-LD", () => {
  it("buildHomepageJsonLd includes SoftwareApplication and Organization on www origin", () => {
    const ld = buildHomepageJsonLd() as { "@graph": Record<string, unknown>[] };
    const types = ld["@graph"].map((n) => n["@type"]);
    expect(types).toContain("SoftwareApplication");
    expect(types).toContain("Organization");
    for (const node of ld["@graph"]) {
      if (typeof node.url === "string") {
        expect(new URL(node.url).origin).toBe(CANONICAL_ORIGIN);
        expect(new URL(node.url).origin).toBe("https://www.ink-book.com");
      }
    }
  });

  it("buildTattooBookingSoftwareJsonLd matches FAQ copy verbatim", () => {
    const ld = buildTattooBookingSoftwareJsonLd() as {
      "@graph": Record<string, unknown>[];
    };
    const faqPage = ld["@graph"].find((n) => n["@type"] === "FAQPage") as {
      mainEntity: { name: string; acceptedAnswer: { text: string } }[];
    };
    expect(faqPage.mainEntity).toHaveLength(TATTOO_BOOKING_SOFTWARE_FAQS.length);
    faqPage.mainEntity.forEach((entity, i) => {
      expect(entity.name).toBe(TATTOO_BOOKING_SOFTWARE_FAQS[i].question);
      expect(entity.acceptedAnswer.text).toBe(
        TATTOO_BOOKING_SOFTWARE_FAQS[i].answer
      );
    });
    const software = ld["@graph"].find(
      (n) => n["@type"] === "SoftwareApplication"
    ) as { url: string };
    expect(new URL(software.url).origin).toBe("https://www.ink-book.com");
    expect(software.url).toBe(`${CANONICAL_ORIGIN}/tattoo-booking-software`);
  });
});

describe("buildArtistProfileJsonLd", () => {
  const artist: ArtistProfile = {
    slug: "miguel",
    name: "Miguel",
    location: "Austin, TX",
    bio: "Realism specialist <custom>",
    styles: ["Realism"],
    instagram: "https://www.instagram.com/miguel_tattoos/",
    portfolio: [
      { id: "p1", imageUrl: "/portfolio/MiguelTat1.JPEG" },
      { id: "p2", imageUrl: "https://cdn.example.com/a.jpg" },
    ],
  };

  it("builds LocalBusiness/Person + ImageGallery with canonical URL", () => {
    const ld = buildArtistProfileJsonLd(artist) as {
      "@graph": Record<string, unknown>[];
    };
    const person = ld["@graph"][0];
    expect(person["@type"]).toEqual(["LocalBusiness", "Person"]);
    expect(person.url).toBe("https://www.ink-book.com/miguel");
    expect(new URL(String(person.url)).origin).toBe("https://www.ink-book.com");
    expect(person.name).toBe("Miguel");
    expect(person.description).toBe("Realism specialist <custom>");

    const gallery = ld["@graph"].find((n) => n["@type"] === "ImageGallery");
    expect(gallery).toBeTruthy();

    const serialized = serializeJsonLd(ld);
    expect(serialized).toContain("\\u003c");
    expect(serialized).not.toMatch(/<\/script>/i);
  });

  it("omits optional fields and gallery when missing", () => {
    const ld = buildArtistProfileJsonLd({
      slug: "ada",
      name: "Ada",
      location: "",
      bio: "",
      styles: [],
      instagram: "",
      portfolio: [],
    }) as { "@graph": Record<string, unknown>[] };

    // The artist, plus InkBook itself. No gallery.
    expect(ld["@graph"].map((node) => node["@type"])).toEqual([ld["@graph"][0]["@type"], "SoftwareApplication", "Organization"]);
    expect(ld["@graph"][0].address).toBeUndefined();
    expect(ld["@graph"][0].description).toBeUndefined();
    expect(ld["@graph"][0].sameAs).toBeUndefined();
    expect(ld["@graph"][0].image).toBeUndefined();
  });
});

describe("buildDirectoryJsonLd", () => {
  it("lists each artist with their page", () => {
    const ld = buildDirectoryJsonLd([
      { slug: "ada", name: "Ada", location: "", styles: [], bio: "", thumbnail: null, portfolioCount: 1 },
    ]) as { "@graph": Record<string, unknown>[] };
    expect(ld["@graph"][0]).toMatchObject({
      "@type": "ItemList",
      itemListElement: [{ position: 1, name: "Ada", url: "https://www.ink-book.com/ada" }],
    });
  });
});
