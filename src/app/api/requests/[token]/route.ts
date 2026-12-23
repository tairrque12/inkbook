import { getAdminSupabase } from '@/lib/admin-supabase'
import { readRequestToken, requestPath } from '@/lib/request-token'
import { requestStage } from '@/lib/request-stage'
import { artistUpdateEmail, bookedEmail, sendEmail } from '@/lib/emails'
import { siteOrigin } from '@/lib/base-url'
import { allowUpload } from '@/lib/upload-rate-limit'
import { ConsultationService, MigrationNeededError } from '@/services/consultation-service'
import { closeArtistDate, getArtistContact } from '@/services/artist-directory'
import { loadRequestRoom } from '@/services/request-room'

type Params = { params: Promise<{ token: string }> }

const NOT_FOUND = () => Response.json({ error: "This link doesn't match a request" }, { status: 404 })
const STALE = () =>
  Response.json({ error: 'This request changed since you opened it. Here is the latest.' }, { status: 409 })

export async function GET(_req: Request, { params }: Params) {
  const id = readRequestToken((await params).token)
  if (!id) return NOT_FOUND()
  try {
    const room = await loadRequestRoom(getAdminSupabase(), id)
    return room ? Response.json({ room }) : NOT_FOUND()
  } catch (err) {
    console.error('[request] load failed:', err)
    return Response.json({ error: "Couldn't load your request" }, { status: 500 })
  }
}

export async function POST(req: Request, { params }: Params) {
  const id = readRequestToken((await params).token)
  if (!id) return NOT_FOUND()

  const body = (await req.json().catch(() => null)) as
    | { action?: string; body?: string; offerSentAt?: string }
    | null
  if (!body?.action) return Response.json({ error: 'Invalid request body' }, { status: 400 })
  if (!allowUpload(`request:${id}`)) {
    return Response.json({ error: 'Too many updates at once. Try again in a few minutes.' }, { status: 429 })
  }

  try {
    const db = getAdminSupabase()
    const service = new ConsultationService(db as never)
    const c = await service.get(id)
    if (!c) return NOT_FOUND()
    const artist = await getArtistContact(db, c.artistSlug)
    const stage = requestStage(c)
    const notifyArtist = (kind: Parameters<typeof artistUpdateEmail>[0]['kind'], text?: string) =>
      sendEmail(
        artist.email,
        artistUpdateEmail({ customerName: c.customerName, kind, body: text, inboxUrl: artist.inboxUrl }),
      )

    switch (body.action) {
      case 'accept': {
        if (stage !== 'offered' || !c.offer || body.offerSentAt !== c.offer.sentAt) return STALE()
        const needsDeposit = c.offer.deposit !== ''
        const ok = await service.decide(id, c.offer.sentAt, 'accepted', {
          status: needsDeposit ? 'approved' : 'confirmed',
          depositState: needsDeposit ? 'due' : null,
        })
        if (!ok) return STALE()
        if (!needsDeposit) {
          await closeArtistDate(db, c.artistSlug, c.offer.date)
          await sendEmail(
            c.customerEmail,
            bookedEmail({ artistName: artist.name, offer: c.offer, roomUrl: siteOrigin() + requestPath(id) }),
          )
        }
        await notifyArtist(needsDeposit ? 'accepted' : 'booked')
        break
      }
      case 'decline': {
        if (stage !== 'offered' || !c.offer || body.offerSentAt !== c.offer.sentAt) return STALE()
        const ok = await service.decide(id, c.offer.sentAt, 'declined', {
          status: 'approved',
          depositState: null,
        })
        if (!ok) return STALE()
        await notifyArtist('declined')
        break
      }
      case 'deposit_sent': {
        if (stage !== 'deposit' || !(await service.markDepositSent(id))) return STALE()
        await notifyArtist('deposit-sent')
        break
      }
      case 'message': {
        const text = typeof body.body === 'string' ? body.body.trim() : ''
        if (!text) return Response.json({ error: 'Write a message first' }, { status: 400 })
        if (text.length > 2000) {
          return Response.json({ error: 'Keep messages under 2,000 characters' }, { status: 400 })
        }
        await service.addMessage(id, 'client', text)
        await notifyArtist('message', text)
        break
      }
      default:
        return Response.json({ error: 'Unknown action' }, { status: 400 })
    }

    return Response.json({ room: await loadRequestRoom(db, id) })
  } catch (err) {
    if (err instanceof MigrationNeededError) {
      return Response.json(
        { error: "Messages aren't switched on for this artist yet. Reply to them directly for now." },
        { status: 503 },
      )
    }
    console.error('[request] update failed:', err)
    return Response.json({ error: "That didn't save. Please try again." }, { status: 500 })
  }
}
