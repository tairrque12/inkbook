import { getAdminSupabase } from '@/lib/admin-supabase'
import { readRequestToken } from '@/lib/request-token'
import { buildIcs } from '@/lib/offer'
import { loadRequestRoom } from '@/services/request-room'

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const id = readRequestToken((await params).token)
  if (!id) return new Response('Not found', { status: 404 })
  try {
    const room = await loadRequestRoom(getAdminSupabase(), id)
    if (!room?.offer || room.stage !== 'booked') return new Response('Not found', { status: 404 })
    return new Response(
      buildIcs({ uid: id, artistName: room.artist.name, location: room.artist.location, offer: room.offer }),
      {
        headers: {
          'Content-Type': 'text/calendar; charset=utf-8',
          'Content-Disposition': 'attachment; filename="tattoo-appointment.ics"',
          'Cache-Control': 'private, no-store',
        },
      },
    )
  } catch (err) {
    console.error('[request] calendar failed:', err)
    return new Response("Couldn't create the calendar file", { status: 500 })
  }
}
