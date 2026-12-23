import { getArtist } from '@/lib/mock-artists'
import { requireAuth } from '@/lib/admin-supabase'
import { buildAuthUrl, getOAuthConfig, newOAuthState, oauthStateCookie } from '@/lib/google-oauth'
import { isValidArtistSlug } from '@/lib/session-auth'
import { withApiMetrics } from '@/lib/posthog-metrics'

export const GET = withApiMetrics(
  '/api/auth/google/[slug]',
  async (
    req: Request,
    { params }: { params: Promise<{ slug: string }> },
  ) => {
    const { slug } = await params
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3000'

    // Only the artist may attach a calendar to their own page.
    if (!isValidArtistSlug(slug) || !(await requireAuth(req, slug))) {
      return Response.redirect(new URL(getArtist(slug) ? `/admin/${slug}` : '/login', baseUrl), 302)
    }

    let config
    try {
      config = getOAuthConfig(baseUrl)
    } catch {
      return new Response(
        'OAuth not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.',
        { status: 503 },
      )
    }

    const state = newOAuthState(slug)
    return new Response(null, {
      status: 302,
      headers: {
        Location: buildAuthUrl(config, state).toString(),
        'Set-Cookie': oauthStateCookie(state, 600),
      },
    })
  },
)
