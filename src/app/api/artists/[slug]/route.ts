import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  SESSION_COOKIE,
  isArtistAuthenticated,
  isValidArtistSlug,
} from "@/lib/session-auth";
import { withApiMetrics } from "@/lib/posthog-metrics";

function getAdminClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase env vars not set");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

export const GET = withApiMetrics(
  "/api/artists/[slug]",
  async (
    _req: NextRequest,
    { params }: { params: Promise<{ slug: string }> }
  ) => {
    const { slug } = await params;
    const db = getAdminClient();
    const { data, error } = await db
      .from("artists")
      // Public endpoint: list columns so the artist's email never leaves the server.
      .select("slug, name, location, bio, styles, instagram, portfolio, pricing, available_dates")
      .eq("slug", slug)
      .single();
    if (error || !data) return NextResponse.json({ error: "Artist not found" }, { status: 404 });
    return NextResponse.json(data);
  }
);

export const PATCH = withApiMetrics(
  "/api/artists/[slug]",
  async (
    req: NextRequest,
    { params }: { params: Promise<{ slug: string }> }
  ) => {
    const { slug } = await params;

    if (!slug || !isValidArtistSlug(slug)) {
      return NextResponse.json({ error: "Invalid artist slug" }, { status: 400 });
    }

    if (!(await isArtistAuthenticated(slug))) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid body" }, { status: 400 });
    }

    const allowed = ["location", "bio", "instagram", "styles", "plan", "onboarding_complete", "name", "portfolio", "pricing", "available_dates"];
    const update: Record<string, unknown> = {};
    for (const key of allowed) {
      if (key in body) update[key] = body[key];
    }

    if (Object.keys(update).length === 0) {
      return NextResponse.json({ error: "No valid fields to update" }, { status: 400 });
    }

    const db = getAdminClient();
    const { error } = await db.from("artists").update(update).eq("slug", slug);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    return NextResponse.json({ ok: true });
  }
);

export const DELETE = withApiMetrics(
  "/api/artists/[slug]",
  async (
    _req: NextRequest,
    { params }: { params: Promise<{ slug: string }> }
  ) => {
    const { slug } = await params;

    if (!(await isArtistAuthenticated(slug))) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const db = getAdminClient();

    // Fetch the artist's auth user ID before deleting
    const { data: artist, error: fetchError } = await db
      .from("artists")
      .select("id")
      .eq("slug", slug)
      .single();

    if (fetchError || !artist) {
      return NextResponse.json({ error: "Artist not found" }, { status: 404 });
    }

    // Delete artist row first (FK cascade will clean related rows if any)
    const { error: deleteError } = await db.from("artists").delete().eq("slug", slug);
    if (deleteError) return NextResponse.json({ error: deleteError.message }, { status: 500 });

    // Delete the Supabase auth user
    await db.auth.admin.deleteUser(artist.id);

    const res = NextResponse.json({ ok: true });
    res.cookies.delete(`${SESSION_COOKIE}-${slug}`);
    return res;
  }
);
