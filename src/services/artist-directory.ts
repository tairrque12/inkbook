import type { SupabaseClient } from '@supabase/supabase-js'
import { getArtist } from '@/lib/mock-artists'
import { siteOrigin } from '@/lib/base-url'
import { SlotService } from '@/services/slot-service'

/** What request emails and rooms need to know about an artist. */
export interface ArtistContact {
  slug: string
  name: string
  email: string | null
  location: string
  /** Built-in artists sign in at /admin, self-serve artists at /dashboard. */
  inboxUrl: string
}

export async function getArtistContact(db: SupabaseClient, slug: string): Promise<ArtistContact> {
  const { data } = await db
    .from('artists')
    .select('name, email, location')
    .eq('slug', slug)
    .maybeSingle()
  const builtIn = getArtist(slug)
  return {
    slug,
    name: data?.name ?? builtIn?.name ?? slug,
    email: data?.email ?? (builtIn ? process.env.ARTIST_EMAIL ?? null : null),
    location: data?.location ?? builtIn?.location ?? '',
    inboxUrl: `${siteOrigin()}/${builtIn ? 'admin' : 'dashboard'}/${slug}`,
  }
}

/** Remove a booked day from wherever this artist's open dates are kept. */
export async function closeArtistDate(db: SupabaseClient, slug: string, date: string): Promise<void> {
  await new SlotService(db as never).closeDate(slug, date)
  // Write only if nobody changed the list since we read it, so two bookings
  // at once can't put each other's day back.
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data } = await db.from('artists').select('available_dates').eq('slug', slug).maybeSingle()
    const dates: string[] = data?.available_dates ?? []
    if (!dates.includes(date)) return
    const { data: saved } = await db
      .from('artists')
      .update({ available_dates: dates.filter((d) => d !== date) })
      .eq('slug', slug)
      .eq('available_dates', `{${dates.map((d) => JSON.stringify(d)).join(',')}}`)
      .select('slug')
    if (saved?.length) return
  }
  // The booking itself is already saved, so report this instead of failing it.
  console.error('[inkbook] Could not take a booked day off the calendar', slug, date)
}
