import { Resend } from "resend";
import { createClient } from "@supabase/supabase-js";
import {
  validateImageFiles,
  shouldEmbedInline,
  buildInlineImageHtml,
  buildImageAttachments,
} from "@/lib/image-utils";
import type { ImagePayload } from "@/lib/image-utils";
import { ConsultationService } from "@/services/consultation-service";
import { getArtist } from "@/lib/mock-artists";
import { isValidArtistSlug } from "@/lib/session-auth";
import { escapeHtml, safeHttpsUrl } from "@/lib/escape-html";
import {
  parsePinnedReference,
  safePinnedImageHref,
  validateReferenceUrls,
} from "@/lib/reference-urls";
import { withApiMetrics } from "@/lib/posthog-metrics";
import { briefFacts, parseBrief } from "@/lib/brief";
import { requestPath } from "@/lib/request-token";
import { requestReceivedEmail, sendEmail } from "@/lib/emails";
import { allowUpload, clientIpFromHeaders } from "@/lib/upload-rate-limit";
import { siteOrigin } from "@/lib/base-url";

export const config = {
  api: { bodyParser: { sizeLimit: "35mb" } },
};

interface ResolvedArtist {
  slug: string;
  name: string;
  /** Null when nobody configured one: the request still reaches their inbox. */
  email: string | null;
}

async function resolveArtist(artistSlug: string): Promise<
  | { ok: true; artist: ResolvedArtist }
  | { ok: false; status: 404; error: string }
> {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  let dbArtist: { slug: string; name: string; email: string | null } | null = null;

  if (supabaseUrl && supabaseKey) {
    try {
      const db = createClient(supabaseUrl, supabaseKey);
      const { data } = await db
        .from("artists")
        .select("slug, name, email")
        .eq("slug", artistSlug)
        .single();
      if (data) {
        dbArtist = {
          slug: data.slug,
          name: data.name,
          email: data.email ?? null,
        };
      }
    } catch (err) {
      console.error("[inkbook] Failed to look up artist:", err);
    }
  }

  if (dbArtist?.email) {
    return {
      ok: true,
      artist: { slug: dbArtist.slug, name: dbArtist.name, email: dbArtist.email },
    };
  }

  const mock = getArtist(artistSlug);
  const fallbackEmail = process.env.ARTIST_EMAIL;

  if (!dbArtist && !mock) {
    return { ok: false, status: 404, error: "Artist not found" };
  }

  return {
    ok: true,
    artist: {
      slug: artistSlug,
      name: dbArtist?.name ?? mock?.name ?? artistSlug,
      // Only built-in artists may use the shared address, never a self-serve one.
      email: mock && fallbackEmail ? fallbackEmail : null,
    },
  };
}

function buildReferenceLinksHtml(urls: string[]): string {
  if (urls.length === 0) return "";
  const items = urls
    .map((u, i) => {
      const safe = safeHttpsUrl(u);
      if (!safe) return "";
      return `<li><a href="${escapeHtml(safe)}">Reference ${i + 1}</a></li>`;
    })
    .filter(Boolean)
    .join("");
  if (!items) return "";
  return `<p><strong>Reference Images:</strong></p><ul>${items}</ul>`;
}

export const POST = withApiMetrics("/api/contact", async (req: Request) => {
  // Each request emails two people, so one visitor can't be allowed to loop it.
  if (!allowUpload(`contact:${clientIpFromHeaders(req.headers)}`)) {
    return Response.json(
      { error: "Too many requests. Please wait a few minutes and try again." },
      { status: 429 }
    );
  }
  const body = await req.json();
  const {
    name,
    email,
    phone,
    idea,
    placement,
    preferredDate,
    budget,
    sessionTier,
    message,
    artistSlug,
    flexibleDates,
  } = body;
  const images: ImagePayload[] = Array.isArray(body.images) ? body.images : [];

  if (!name || !email || !idea) {
    return Response.json({ error: "Missing required fields" }, { status: 400 });
  }

  if (typeof artistSlug !== "string" || !artistSlug.trim()) {
    return Response.json({ error: "artistSlug is required" }, { status: 400 });
  }

  const cleanSlug = artistSlug.trim().toLowerCase();
  if (!isValidArtistSlug(cleanSlug)) {
    return Response.json({ error: "Invalid artist slug" }, { status: 400 });
  }

  const brief = parseBrief(body.brief);

  const pinnedParsed = parsePinnedReference(body.pinnedReference);
  if (pinnedParsed && "error" in pinnedParsed) {
    return Response.json({ error: pinnedParsed.error }, { status: 400 });
  }
  const pinnedReference = pinnedParsed;

  const refsResult = validateReferenceUrls(body.referenceUrls);
  if (!Array.isArray(refsResult)) {
    return Response.json({ error: refsResult.error }, { status: 400 });
  }
  const referenceUrls = refsResult;

  if (images.length > 0) {
    const imageError = validateImageFiles(
      images.map((img) => ({
        name: img.name,
        type: img.type,
        size: Math.round(img.data.length * 0.75),
      }))
    );
    if (imageError) {
      return Response.json({ error: imageError }, { status: 400 });
    }
  }

  const resolved = await resolveArtist(cleanSlug);
  if (!resolved.ok) {
    return Response.json({ error: resolved.error }, { status: resolved.status });
  }

  const artist = resolved.artist;
  const flexible =
    flexibleDates === true ||
    flexibleDates === "true" ||
    body.flexible_dates === true ||
    body.flexible_dates === "true";

  const tierLabel =
    (typeof sessionTier === "string" && sessionTier.trim()) ||
    (typeof budget === "string" && budget.trim()) ||
    "";

  const placementLabel =
    typeof placement === "string" && placement.trim() ? placement.trim() : "";

  const messageParts: string[] = [];
  if (typeof message === "string" && message.trim()) messageParts.push(message.trim());
  if (flexible) messageParts.push("[Flexible dates: yes — artist may suggest nearby openings]");
  const facts = briefFacts(brief);
  if (facts.length) messageParts.push(`[Brief: ${facts.join(" · ")}]`);
  if (pinnedReference) {
    messageParts.push(
      `[Pinned portfolio reference: ${pinnedReference.title} — ${pinnedReference.imageUrl}]`
    );
  }
  const combinedMessage = messageParts.length ? messageParts.join("\n\n") : undefined;

  const storedReferenceUrls = [
    ...referenceUrls,
    ...images.map((img) => `data:${img.type};base64,${img.data}`),
  ];

  // Best effort: an email alone still reaches the artist if the database is down.
  // If neither works we must say so, or the client waits on a request nobody has.
  let roomPath: string | null = null;
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (supabaseUrl && supabaseKey) {
    try {
      const db = createClient(supabaseUrl, supabaseKey);
      const consultations = new ConsultationService(db as never);
      const saved = await consultations.create({
        artistSlug: artist.slug,
        customerName: name,
        customerEmail: email,
        customerPhone: phone,
        tattooIdea: idea,
        placement: placementLabel || undefined,
        budget: tierLabel || undefined,
        preferredDate,
        message: combinedMessage,
        referenceImageUrls: storedReferenceUrls,
        brief,
      });
      if (saved?.id) roomPath = requestPath(saved.id);
    } catch (err) {
      console.error("[inkbook] Failed to write consultation to Supabase:", err);
    }
  }

  const apiKey = process.env.RESEND_API_KEY;

  // In dev/test with missing or placeholder key, log and return success (no PII)
  if (!artist.email || !apiKey || apiKey.includes("placeholder")) {
    if (!roomPath && process.env.NODE_ENV === "production") {
      return Response.json(
        { error: "Your request didn't go through. Please try again in a minute." },
        { status: 503 }
      );
    }
    console.log("[inkbook] Consultation request (email not sent — not configured):", {
      artistSlug: artist.slug,
      hasPinnedRef: Boolean(pinnedReference),
      refCount: referenceUrls.length + images.length,
      hasPlacement: Boolean(placementLabel),
      flexibleDates: flexible,
    });
    return Response.json({ success: true, roomPath });
  }

  const resend = new Resend(apiKey);

  const embedInline = images.length > 0 && shouldEmbedInline(images);
  const inlineHtml = embedInline ? buildInlineImageHtml(images) : "";
  const attachments = !embedInline && images.length > 0 ? buildImageAttachments(images) : [];
  const legacyImageSection =
    images.length === 0
      ? ""
      : embedInline
        ? `<p><strong>Reference Images (attachments):</strong></p>${inlineHtml}`
        : `<p><strong>Reference Images:</strong> ${images.length} image${images.length > 1 ? "s" : ""} attached.</p>`;
  const storageImageSection = buildReferenceLinksHtml(referenceUrls);

  const pinnedHtml = pinnedReference
    ? (() => {
        // Defense in depth: reject protocol-relative //evil.com even if parsePinnedReference missed it
        const href = safePinnedImageHref(pinnedReference.imageUrl);
        const title = escapeHtml(pinnedReference.title);
        if (!href) return `<p><strong>Pinned reference:</strong> ${title}</p>`;
        const safeHref = escapeHtml(href);
        return `<p><strong>Pinned reference:</strong> <a href="${safeHref}">${title}</a></p>`;
      })()
    : "";

  const subjectName = String(name).replace(/[\r\n<>]/g, "").slice(0, 120);

  try {
    const { error } = (await resend.emails.send({
      from: "inkbook <noreply@ink-book.com>",
      to: artist.email,
      // Hitting reply in the inbox goes to the client, not to noreply.
      ...(/^[^\s@<>]+@[^\s@<>]+$/.test(String(email)) ? { replyTo: String(email) } : {}),
      subject: `New consultation request from ${subjectName}`,
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 32px; background: #fff; color: #17131f;">
          <h2 style="color: #4527a0; margin-top: 0;">New Consultation Request</h2>
          <p><strong>Artist:</strong> ${escapeHtml(artist.name)}</p>
          <p><strong>Name:</strong> ${escapeHtml(name)}</p>
          <p><strong>Email:</strong> ${escapeHtml(email)}</p>
          <p><strong>Phone:</strong> ${escapeHtml(phone ?? "")}</p>
          <p><strong>Tattoo Idea:</strong> ${escapeHtml(idea)}</p>
          <p><strong>Placement:</strong> ${escapeHtml(placementLabel)}</p>
          <p><strong>Brief:</strong> ${escapeHtml(facts.join(" · "))}</p>
          <p><strong>Session / Budget:</strong> ${escapeHtml(tierLabel)}</p>
          <p><strong>Preferred Date:</strong> ${escapeHtml(preferredDate ?? "")}</p>
          <p><strong>Flexible dates:</strong> ${flexible ? "Yes" : "No"}</p>
          <p><strong>Message:</strong> ${escapeHtml(combinedMessage ?? "")}</p>
          ${pinnedHtml}
          ${storageImageSection}
          ${legacyImageSection}
        </div>
      `,
      ...(attachments.length > 0 && { attachments }),
    })) ?? {};
    if (error) throw new Error(error.message);
  } catch (err) {
    console.error("[inkbook] Resend error:", err);
    // Saved requests are in the artist's inbox, so asking the client to resend
    // would only create duplicates.
    if (!roomPath) {
      return Response.json({ error: "Failed to send email" }, { status: 500 });
    }
  }

  if (roomPath) {
    await sendEmail(
      String(email),
      requestReceivedEmail({ artistName: artist.name, roomUrl: siteOrigin() + roomPath })
    );
  }

  return Response.json({ success: true, roomPath });
});
