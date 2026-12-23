import { getAdminSupabase, requireAuth } from '@/lib/admin-supabase'
import { ConsultationService, MigrationNeededError } from '@/services/consultation-service'
import { getArtistContact } from '@/services/artist-directory'
import { clientMessageEmail, sendEmail } from '@/lib/emails'
import { requestPath } from '@/lib/request-token'
import { siteOrigin } from '@/lib/base-url'

type Params = { params: Promise<{ slug: string; id: string }> }

export async function GET(req: Request, { params }: Params) {
  const { slug, id } = await params
  if (!await requireAuth(req, slug)) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const service = new ConsultationService(getAdminSupabase() as never)
    if (!await service.get(id, slug)) return Response.json({ error: 'Request not found' }, { status: 404 })
    return Response.json({ messages: await service.messages(id), roomUrl: siteOrigin() + requestPath(id) })
  } catch (err) {
    console.error('[admin] messages load error:', err)
    return Response.json({ error: "Couldn't load messages" }, { status: 500 })
  }
}

export async function POST(req: Request, { params }: Params) {
  const { slug, id } = await params
  if (!await requireAuth(req, slug)) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const input = (await req.json().catch(() => null)) as { body?: unknown } | null
  const text = typeof input?.body === 'string' ? input.body.trim() : ''
  if (!text || text.length > 2000) {
    return Response.json({ error: 'Messages must be 1 to 2,000 characters' }, { status: 400 })
  }

  try {
    const db = getAdminSupabase()
    const service = new ConsultationService(db as never)
    const consultation = await service.get(id, slug)
    if (!consultation) return Response.json({ error: 'Request not found' }, { status: 404 })
    const message = await service.addMessage(id, 'artist', text)
    const artist = await getArtistContact(db, slug)
    const emailed = await sendEmail(
      consultation.customerEmail,
      clientMessageEmail({ artistName: artist.name, body: text, roomUrl: siteOrigin() + requestPath(id) }),
    )
    return Response.json({ message, emailed }, { status: 201 })
  } catch (err) {
    if (err instanceof MigrationNeededError) return Response.json({ error: err.message }, { status: 503 })
    console.error('[admin] message send error:', err)
    return Response.json({ error: "That message didn't send" }, { status: 500 })
  }
}
