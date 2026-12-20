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

export const config = {
  api: { bodyParser: { sizeLimit: "35mb" } },
};

interface ResolvedArtist {
  slug: string;
  name: string;
  email: string;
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

  // Mock-backed artists (e.g. miguel) may use ARTIST_EMAIL when DB has no email.
  if (mock && fallbackEmail) {
    return {
      ok: true,
      artist: {
        slug: artistSlug,
        name: dbArtist?.name ?? mock.name,
        email: fallbackEmail,
      },
    };
  }

  if (!dbArtist && !mock) {
    return { ok: false, status: 404, error: "Artist not found" };
  }

  // Known artist but no deliverable email configured
  return { ok: false, status: 404, error: "Artist not found" };
}

export async function POST(req: Request) {
  const body = await req.json();
  const { name, email, phone, idea, placement, preferredDate, budget, message, artistSlug } = body;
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

  // Write consultation to Supabase (best-effort — don't fail the request if DB is down)
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (supabaseUrl && supabaseKey) {
    try {
      const db = createClient(supabaseUrl, supabaseKey);
      const consultations = new ConsultationService(db as never);
      await consultations.create({
        artistSlug: artist.slug,
        customerName: name,
        customerEmail: email,
        customerPhone: phone,
        tattooIdea: idea,
        placement,
        budget,
        preferredDate,
        message,
        referenceImageUrls: images.map(img => `data:${img.type};base64,${img.data}`),
      });
    } catch (err) {
      console.error("[inkbook] Failed to write consultation to Supabase:", err);
    }
  }

  const apiKey = process.env.RESEND_API_KEY;

  // In dev/test with missing or placeholder key, log and return success
  if (!apiKey || apiKey.includes("placeholder")) {
    console.log("[inkbook] Consultation request (email not sent — no API key):", {
      artistSlug: artist.slug,
      name,
      email,
    });
    return Response.json({ success: true });
  }

  const resend = new Resend(apiKey);

  const embedInline = images.length > 0 && shouldEmbedInline(images);
  const inlineHtml = embedInline ? buildInlineImageHtml(images) : "";
  const attachments = !embedInline && images.length > 0 ? buildImageAttachments(images) : [];
  const imageSection =
    images.length === 0
      ? ""
      : embedInline
        ? `<p><strong>Reference Images:</strong></p>${inlineHtml}`
        : `<p><strong>Reference Images:</strong> ${images.length} image${images.length > 1 ? "s" : ""} attached.</p>`;

  try {
    await resend.emails.send({
      from: "inkbook <noreply@ink-book.com>",
      to: artist.email,
      subject: `New consultation request from ${name}`,
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 32px; background: #000; color: #F5F0E8;">
          <h2 style="color: #C9A96E; margin-top: 0;">New Consultation Request</h2>
          <p><strong>Artist:</strong> ${artist.name}</p>
          <p><strong>Name:</strong> ${name}</p>
          <p><strong>Email:</strong> ${email}</p>
          <p><strong>Phone:</strong> ${phone}</p>
          <p><strong>Tattoo Idea:</strong> ${idea}</p>
          <p><strong>Preferred Date:</strong> ${preferredDate}</p>
          <p><strong>Budget:</strong> ${budget}</p>
          <p><strong>Message:</strong> ${message}</p>
          ${imageSection}
        </div>
      `,
      ...(attachments.length > 0 && { attachments }),
    });
  } catch (err) {
    console.error("[inkbook] Resend error:", err);
    return Response.json({ error: "Failed to send email" }, { status: 500 });
  }

  return Response.json({ success: true });
}
