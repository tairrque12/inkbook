import { NextRequest, NextResponse } from "next/server";
import { withApiMetrics } from "@/lib/posthog-metrics";

const SESSION_COOKIE = "inkbook-session";

export const POST = withApiMetrics("/api/auth/dashboard-logout", async (req: NextRequest) => {
  const { slug } = await req.json().catch(() => ({ slug: "" }));
  const res = NextResponse.json({ ok: true });
  if (slug) {
    res.cookies.delete(`${SESSION_COOKIE}-${slug}`);
  }
  return res;
});
