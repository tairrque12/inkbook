import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { verifySessionToken } from "@/lib/admin-auth";
import { withApiMetrics } from "@/lib/posthog-metrics";

export const GET = withApiMetrics("/api/auth/me", async (req: NextRequest) => {
  const cookieHeader = req.cookies.getAll();

  for (const cookie of cookieHeader) {
    if (cookie.name.startsWith("inkbook-session-")) {
      const slug = cookie.name.replace("inkbook-session-", "");
      const valid = await verifySessionToken(cookie.value, slug);
      if (valid) {
        // Opaque internal user id only (artists.id) — never email/name/phone.
        let id: string | null = null;
        const url = process.env.SUPABASE_URL;
        const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
        if (url && key) {
          try {
            const db = createClient(url, key, {
              auth: { autoRefreshToken: false, persistSession: false },
            });
            const { data: artist } = await db
              .from("artists")
              .select("id")
              .eq("slug", slug)
              .single();
            if (artist?.id && typeof artist.id === "string") {
              id = artist.id;
            }
          } catch {
            // Fail-open: auth still works without id for identify.
          }
        }
        return NextResponse.json({ authenticated: true, slug, id });
      }
    }
  }

  return NextResponse.json({ authenticated: false, slug: null, id: null });
});
