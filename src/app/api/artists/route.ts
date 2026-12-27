import { NextResponse } from "next/server";
import { listDirectoryArtists } from "@/lib/directory";
import { withApiMetrics } from "@/lib/posthog-metrics";

export const dynamic = "force-dynamic";

export const GET = withApiMetrics("/api/artists", async () => NextResponse.json(await listDirectoryArtists()));
