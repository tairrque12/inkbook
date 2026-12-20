import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createClient } from '@supabase/supabase-js'
import { createSessionToken, verifyPassword } from './admin-auth'
import { getAdminSupabase, getOrSeedPasswordHash, requireAuth } from './admin-supabase'

vi.mock('@supabase/supabase-js', () => ({ createClient: vi.fn() }))

const upsert = vi.fn()
const single = vi.fn()
const eq = vi.fn(() => ({ single }))
const select = vi.fn(() => ({ eq }))
const from = vi.fn(() => ({ select, upsert }))

beforeEach(() => {
  vi.stubEnv('SUPABASE_URL', 'https://example.supabase.co')
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-only-key')
  vi.stubEnv('ADMIN_PASSWORD', 'test-password')
  vi.stubEnv('ADMIN_TOKEN_SECRET', 'test-secret')
  vi.mocked(createClient).mockReturnValue({ from } as unknown as ReturnType<typeof createClient>)
})

afterEach(() => {
  vi.clearAllMocks()
  vi.unstubAllEnvs()
})

describe('admin Supabase helpers', () => {
  it('configures the admin client using server-only credentials', () => {
    getAdminSupabase()
    expect(createClient).toHaveBeenCalledWith('https://example.supabase.co', 'test-only-key')
  })

  it.each(['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'])('rejects missing %s', name => {
    vi.stubEnv(name, '')
    expect(() => getAdminSupabase()).toThrow('must be set')
    expect(createClient).not.toHaveBeenCalled()
  })

  it('retrieves an existing artist hash without resetting it', async () => {
    single.mockResolvedValueOnce({ data: { password_hash: 'stored-hash' } })
    expect(await getOrSeedPasswordHash('miguel')).toBe('stored-hash')
    expect(eq).toHaveBeenCalledWith('slug', 'miguel')
    expect(upsert).not.toHaveBeenCalled()
  })

  it('seeds a missing hash using bcrypt, not the plaintext password', async () => {
    single.mockResolvedValueOnce({ data: null })
    upsert.mockResolvedValueOnce({ error: null })
    const hash = await getOrSeedPasswordHash('miguel')
    expect(hash).not.toBe('test-password')
    expect(await verifyPassword('test-password', hash!)).toBe(true)
    expect(upsert).toHaveBeenCalledWith({ slug: 'miguel', password_hash: hash })
  })

  it('does not seed when no admin password is configured', async () => {
    single.mockResolvedValueOnce({ data: null })
    vi.stubEnv('ADMIN_PASSWORD', '')
    expect(await getOrSeedPasswordHash('miguel')).toBeNull()
    expect(upsert).not.toHaveBeenCalled()
  })

  it('accepts the signed artist cookie amongst unrelated cookies', async () => {
    const token = await createSessionToken('miguel')
    const req = new Request('https://example.test', { headers: { cookie: `other=a=b; inkbook-admin-miguel=${token}` } })
    expect(await requireAuth(req, 'miguel')).toBe(true)
    expect(await requireAuth(req, 'different')).toBe(false)
  })

  it('rejects a missing or invalid cookie', async () => {
    expect(await requireAuth(new Request('https://example.test'), 'miguel')).toBe(false)
    const req = new Request('https://example.test', { headers: { cookie: 'inkbook-admin-miguel=invalid' } })
    expect(await requireAuth(req, 'miguel')).toBe(false)
  })
})
