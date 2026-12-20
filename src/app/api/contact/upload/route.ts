import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "crypto";
import { isValidArtistSlug } from "@/lib/session-auth";
import {
  extensionForMime,
  isPortfolioMime,
  magicBytesMatchMime,
} from "@/lib/image-mime";
import { MAX_BYTES_PER_IMAGE } from "@/lib/image-utils";

function getAdminClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase env vars not set");
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/**
 * Public multipart upload for consultation reference photos.
 * Stores under portfolio/consultation-refs/<slug>/<uuid>.<ext> after MIME + magic-byte checks.
 */
export async function POST(req: NextRequest) {
  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const artistSlugRaw = formData.get("artistSlug");
  const artistSlug =
    typeof artistSlugRaw === "string" ? artistSlugRaw.trim().toLowerCase() : "";

  if (!artistSlug || !isValidArtistSlug(artistSlug)) {
    return NextResponse.json({ error: "Invalid artist slug" }, { status: 400 });
  }

  // Extra path-traversal guard beyond slug charset validation
  if (artistSlug.includes("..") || artistSlug.includes("/") || artistSlug.includes("\\")) {
    return NextResponse.json({ error: "Invalid artist slug" }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  if (!isPortfolioMime(file.type)) {
    return NextResponse.json(
      { error: "Only JPEG, PNG, and WebP are accepted" },
      { status: 400 }
    );
  }

  if (file.size > MAX_BYTES_PER_IMAGE) {
    return NextResponse.json(
      { error: "File must be under 10MB" },
      { status: 400 }
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);

  if (!magicBytesMatchMime(bytes, file.type)) {
    return NextResponse.json(
      { error: "File content does not match declared content type" },
      { status: 400 }
    );
  }

  const ext = extensionForMime(file.type);
  if (!ext) {
    return NextResponse.json(
      { error: "Only JPEG, PNG, and WebP are accepted" },
      { status: 400 }
    );
  }

  let db;
  try {
    db = getAdminClient();
  } catch {
    return NextResponse.json(
      { error: "Reference upload is temporarily unavailable. Please try again." },
      { status: 503 }
    );
  }

  const filename = `consultation-refs/${artistSlug}/${randomUUID()}.${ext}`;

  const { error } = await db.storage
    .from("portfolio")
    .upload(filename, arrayBuffer, { contentType: file.type, upsert: false });

  if (error) {
    console.error("[inkbook] consultation ref upload failed:", error.message);
    return NextResponse.json(
      { error: "Could not upload reference image. Please try again." },
      { status: 500 }
    );
  }

  const {
    data: { publicUrl },
  } = db.storage.from("portfolio").getPublicUrl(filename);

  return NextResponse.json({ url: publicUrl }, { status: 201 });
}
