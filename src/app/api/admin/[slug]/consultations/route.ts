import { getAdminSupabase, requireAuth } from '@/lib/admin-supabase'
import { ConsultationService } from '@/services/consultation-service'

export async function GET(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params

  if (!await requireAuth(req, slug)) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const db = getAdminSupabase()
    const service = new ConsultationService(db as never)
    const consultations = await service.list(slug)
    return Response.json({ consultations })
  } catch (err) {
    console.error('[admin] consultations list error:', err)
    return Response.json({ error: 'Failed to fetch consultations' }, { status: 500 })
  }
}
