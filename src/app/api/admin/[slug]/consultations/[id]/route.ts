import { getAdminSupabase, requireAuth } from '@/lib/admin-supabase'
import { ConsultationService, MigrationNeededError } from '@/services/consultation-service'
import type { ConsultationStatus } from '@/services/consultation-service'
import { SlotService } from '@/services/slot-service'
import { closeArtistDate, getArtistContact } from '@/services/artist-directory'
import { bookedEmail, declinedEmail, offerEmail, sendEmail } from '@/lib/emails'
import { parseOffer } from '@/lib/offer'
import { requestPath } from '@/lib/request-token'
import { siteOrigin } from '@/lib/base-url'

const VALID_STATUSES: ConsultationStatus[] = ['pending', 'approved', 'declined', 'confirmed']

type Params = { params: Promise<{ slug: string; id: string }> }

export async function DELETE(req: Request, { params }: Params) {
  const { slug, id } = await params
  if (!await requireAuth(req, slug)) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    await new ConsultationService(getAdminSupabase() as never).delete(id, slug)
    return Response.json({ ok: true })
  } catch (err) {
    console.error('[admin] consultation delete error:', err)
    return Response.json({ error: 'Failed to delete consultation' }, { status: 500 })
  }
}

/**
 * Body is one of:
 *   { offer }                    send or revise an offer
 *   { action: 'confirm-deposit'} deposit arrived, lock the date
 *   { status, slotId? }          plain status change
 * `emailed` in the response says whether the client was actually notified.
 */
export async function PATCH(req: Request, { params }: Params) {
  const { slug, id } = await params
  if (!await requireAuth(req, slug)) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  let body: { status?: string; slotId?: string; offer?: unknown; action?: string }
  try {
    body = await req.json()
  } catch {
    return Response.json({ error: 'Invalid request body' }, { status: 400 })
  }

  try {
    const db = getAdminSupabase()
    const service = new ConsultationService(db as never)
    const consultation = await service.get(id, slug)
    if (!consultation) return Response.json({ error: 'Request not found' }, { status: 404 })
    const artist = await getArtistContact(db, slug)
    const roomUrl = siteOrigin() + requestPath(id)

    if (body.offer !== undefined) {
      const offer = parseOffer(body.offer)
      if ('error' in offer) return Response.json({ error: offer.error }, { status: 400 })
      if (consultation.status === 'confirmed') {
        return Response.json({ error: 'This one is already booked' }, { status: 409 })
      }
      await service.sendOffer(id, slug, offer)
      const emailed = await sendEmail(
        consultation.customerEmail,
        offerEmail({ artistName: artist.name, offer, roomUrl }),
      )
      return Response.json({ ok: true, emailed, roomUrl })
    }

    if (body.action === 'confirm-deposit') {
      if (!await service.confirmDeposit(id, slug)) {
        return Response.json({ error: "They haven't accepted an offer yet" }, { status: 409 })
      }
      if (consultation.offer) await closeArtistDate(db, slug, consultation.offer.date)
      const emailed = await sendEmail(
        consultation.customerEmail,
        bookedEmail({ artistName: artist.name, offer: consultation.offer, roomUrl }),
      )
      return Response.json({ ok: true, emailed, roomUrl })
    }

    if (!body.status || !VALID_STATUSES.includes(body.status as ConsultationStatus)) {
      return Response.json({ error: `status must be one of: ${VALID_STATUSES.join(', ')}` }, { status: 400 })
    }

    const status = body.status as ConsultationStatus
    await service.updateStatus(id, slug, status)
    if (status === 'confirmed' && body.slotId) {
      await new SlotService(db as never).markBooked(body.slotId, slug)
    }

    let emailed = false
    if (status === 'declined' && consultation.status !== 'declined') {
      emailed = await sendEmail(consultation.customerEmail, declinedEmail({ artistName: artist.name, roomUrl }))
    } else if (status === 'confirmed' && consultation.status !== 'confirmed') {
      emailed = await sendEmail(
        consultation.customerEmail,
        bookedEmail({ artistName: artist.name, offer: consultation.offer, roomUrl }),
      )
    }
    return Response.json({ ok: true, emailed, roomUrl })
  } catch (err) {
    if (err instanceof MigrationNeededError) {
      return Response.json({ error: err.message }, { status: 503 })
    }
    console.error('[admin] consultation update error:', err)
    return Response.json({ error: 'Failed to update consultation' }, { status: 500 })
  }
}
