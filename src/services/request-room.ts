import type { SupabaseClient } from '@supabase/supabase-js'
import type { TattooBrief } from '@/lib/brief'
import type { Offer } from '@/lib/offer'
import { safeHttpsUrl } from '@/lib/escape-html'
import { requestStage, type RequestStage } from '@/lib/request-stage'
import { ConsultationService, type ConsultationMessage } from '@/services/consultation-service'
import { getArtistContact } from '@/services/artist-directory'

/** Everything the client's private page shows. Never includes the artist's email. */
export interface RequestRoom {
  artist: { slug: string; name: string; location: string }
  customerFirstName: string
  stage: RequestStage
  idea: string
  placement: string | null
  budget: string | null
  preferredDate: string | null
  references: string[]
  brief: TattooBrief | null
  offer: Offer | null
  createdAt: string
  messages: ConsultationMessage[]
}

export async function loadRequestRoom(db: SupabaseClient, id: string): Promise<RequestRoom | null> {
  const service = new ConsultationService(db as never)
  const c = await service.get(id)
  if (!c) return null
  const [artist, messages] = await Promise.all([
    getArtistContact(db, c.artistSlug),
    service.messages(id),
  ])
  const stage = requestStage(c)
  // The payment link is shared only once they've said yes.
  const accepted = stage === 'deposit' || stage === 'deposit-sent' || stage === 'booked'
  return {
    artist: { slug: artist.slug, name: artist.name, location: artist.location },
    customerFirstName: c.customerName.trim().split(/\s+/)[0] ?? '',
    stage,
    idea: c.tattooIdea,
    placement: c.placement,
    budget: c.budget,
    preferredDate: c.preferredDate,
    references: c.referenceImageUrls.filter((u) => safeHttpsUrl(u) !== null),
    brief: c.brief,
    offer: c.offer && (accepted ? c.offer : { ...c.offer, paymentUrl: '' }),
    createdAt: c.createdAt,
    messages,
  }
}
