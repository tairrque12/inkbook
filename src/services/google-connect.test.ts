import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createSessionToken } from '@/lib/admin-auth'

const rpc = vi.fn(async () => ({ error: null }))
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ rpc }) }))

import { GET as start } from '@/app/api/auth/google/[slug]/route'
import { GET as callback } from '@/app/api/auth/google/callback/route'

const BASE = 'https://www.ink-book.test'
const begin = (slug: string, cookie = '') =>
  start(new Request(`${BASE}/api/auth/google/${slug}`, { headers: { cookie } }), {
    params: Promise.resolve({ slug }),
  })
const finish = (state: string, cookie = '') =>
  callback(new Request(`${BASE}/api/auth/google/callback?code=c&state=${state}`, { headers: { cookie } }))

describe('connecting a Google calendar', () => {
  const google = vi.fn()

  beforeEach(() => {
    rpc.mockClear()
    google.mockReset().mockImplementation(async () => Response.json({ access_token: 'a', refresh_token: 'r' }))
    vi.stubGlobal('fetch', google)
    vi.stubEnv('ADMIN_TOKEN_SECRET', 'test')
    vi.stubEnv('GOOGLE_CLIENT_ID', 'id')
    vi.stubEnv('GOOGLE_CLIENT_SECRET', 'secret')
    vi.stubEnv('NEXT_PUBLIC_BASE_URL', BASE)
    vi.stubEnv('SUPABASE_URL', 'https://db.test')
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'k')
  })

  it('sends strangers to sign in', async () => {
    expect((await begin('miguel')).headers.get('location')).toBe(`${BASE}/admin/miguel`)
    expect((await begin('ana')).headers.get('location')).toBe(`${BASE}/login`)
  })

  it("does not let one artist connect another artist's page", async () => {
    const ana = `inkbook-session-ana=${await createSessionToken('ana')}`
    expect((await begin('miguel', ana)).headers.get('location')).toBe(`${BASE}/admin/miguel`)
  })

  it('saves the calendar for the signed-in artist who started', async () => {
    const session = `inkbook-admin-miguel=${await createSessionToken('miguel')}`
    const res = await begin('miguel', session)
    const to = new URL(res.headers.get('location')!)
    expect(to.hostname).toBe('accounts.google.com')
    const state = to.searchParams.get('state')!
    const saved = res.headers.get('set-cookie')!.split(';')[0]

    expect((await finish(state, `${session}; ${saved}`)).status).toBe(200)
    expect(rpc).toHaveBeenCalledWith('save_artist_calendar_token', { p_slug: 'miguel', p_token: 'r' })
  })

  it('refuses a callback this browser did not start, or without a session', async () => {
    const session = `inkbook-admin-miguel=${await createSessionToken('miguel')}`
    const cases = [
      finish('miguel'),
      finish('miguel.x', session),
      finish('miguel.x', `${session}; inkbook-gcal=miguel.y`),
      finish('miguel.x', 'inkbook-gcal=miguel.x'),
      finish('miguel', `${session}; inkbook-gcal=miguel`),
    ]
    for (const res of await Promise.all(cases)) expect(res.status).toBe(403)
    expect(rpc).not.toHaveBeenCalled()
    expect(google).not.toHaveBeenCalledWith(expect.stringContaining('oauth2'), expect.anything())
  })
})
