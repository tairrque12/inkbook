import { createClient } from '@supabase/supabase-js'
import { requireAuth } from '@/lib/admin-supabase'
import { exchangeCodeForTokens, getOAuthConfig, oauthStateCookie, slugFromState } from '@/lib/google-oauth'
import { SupabaseVaultTokenStore } from '@/services/artist-token-store'
import { withApiMetrics } from '@/lib/posthog-metrics'

/** Allowlisted, static error copy — never interpolate user-controlled values. */
const ERROR_COPY = {
  oauthDenied: 'Google authorization was denied. Close this window and try again.',
  missingParams: 'Missing code or state parameter.',
  notSignedIn: 'Sign in to your inkbook dashboard, then connect your calendar again.',
  config: 'Server configuration error. Please contact support.',
  tokenExchange: 'Failed to exchange authorization code with Google. Please try again.',
  noRefreshToken:
    'No refresh token received. Revoke app access in your Google account settings and try again.',
  saveFailed: 'Failed to save calendar connection. Please try again.',
} as const

function getSupabaseAdmin() {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set')
  return createClient(url, key)
}

export const GET = withApiMetrics('/api/auth/google/callback', async (req: Request) => {
  const { searchParams } = new URL(req.url)
  const code = searchParams.get('code')
  const state = searchParams.get('state')
  const oauthError = searchParams.get('error')

  if (oauthError) {
    // Do not echo oauthError — it is a user-controlled query param (reflected XSS).
    return html(errorPage(ERROR_COPY.oauthDenied), 400)
  }

  if (!code || !state) {
    return html(errorPage(ERROR_COPY.missingParams), 400)
  }

  const slug = slugFromState(state, req.headers.get('cookie'))
  if (!slug || !(await requireAuth(req, slug))) {
    return html(errorPage(ERROR_COPY.notSignedIn), 403)
  }

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3000'

  let config
  try {
    config = getOAuthConfig(baseUrl)
  } catch (err) {
    console.error('[inkbook] OAuth callback: missing OAuth env vars:', err)
    return html(errorPage(ERROR_COPY.config), 500)
  }

  let tokens
  try {
    tokens = await exchangeCodeForTokens(config, code)
  } catch (err) {
    console.error('[inkbook] OAuth callback: Google token exchange failed:', err)
    return html(errorPage(ERROR_COPY.tokenExchange), 500)
  }

  if (!tokens.refresh_token) {
    return html(errorPage(ERROR_COPY.noRefreshToken), 400)
  }

  try {
    const store = new SupabaseVaultTokenStore(getSupabaseAdmin() as never)
    await store.saveRefreshToken(slug, tokens.refresh_token)
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err)
    // Constant format string; user-controlled slug/detail are separate arguments.
    console.error('[inkbook] OAuth callback: Supabase write failed', slug, detail, err)
    return html(errorPage(ERROR_COPY.saveFailed), 500)
  }

  return html(successPage(), 200)
})

function html(body: string, status: number) {
  return new Response(body, {
    status,
    headers: { 'Content-Type': 'text/html', 'Set-Cookie': oauthStateCookie('', 0) },
  })
}

function successPage(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Calendar Connected — inkbook</title>
  <style>
    body{background:#62b2e8;color:#0b0b0c;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}
    .card{text-align:center;max-width:420px;padding:2.5rem}
    h1{color:#0b0b0c;font-weight:800;font-size:2rem;margin:0 0 .75rem}
    p{color:#202e39;font-size:.95rem;margin:0}
    svg{display:block;margin:0 auto 1.5rem}
  </style>
</head>
<body>
  <div class="card">
    <svg width="52" height="52" viewBox="0 0 52 52" fill="none">
      <circle cx="26" cy="26" r="25" stroke="#0b0b0c" stroke-width="2"/>
      <path d="M15 26l8 8 14-14" stroke="#0b0b0c" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
    <h1>Calendar connected successfully.</h1>
    <p>Google Calendar is now linked to your inkbook profile. You can close this window.</p>
  </div>
</body>
</html>`
}

function errorPage(message: (typeof ERROR_COPY)[keyof typeof ERROR_COPY]): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Connection Failed — inkbook</title>
  <style>
    body{background:#62b2e8;color:#0b0b0c;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}
    .card{text-align:center;max-width:420px;padding:2.5rem}
    h1{color:#780814;font-weight:800;font-size:1.75rem;margin:0 0 .75rem}
    p{color:#202e39;font-size:.875rem;margin:0}
  </style>
</head>
<body>
  <div class="card">
    <h1>Connection failed.</h1>
    <p>${message}</p>
  </div>
</body>
</html>`
}
