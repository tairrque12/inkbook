import type { TattooBrief } from '@/lib/brief'
import type { Offer } from '@/lib/offer'

export type ConsultationStatus = 'pending' | 'approved' | 'declined' | 'confirmed'

export interface Consultation {
  id: string
  artistSlug: string
  customerName: string
  customerEmail: string
  customerPhone: string | null
  tattooIdea: string
  placement: string | null
  budget: string | null
  preferredDate: string | null  // YYYY-MM-DD
  message: string | null
  referenceImageUrls: string[]
  status: ConsultationStatus
  createdAt: string
  brief: TattooBrief | null
  offer: Offer | null
  clientDecision: 'accepted' | 'declined' | null
  depositState: 'due' | 'sent' | 'received' | null
}

export interface ConsultationMessage {
  id: string
  author: 'artist' | 'client'
  body: string
  createdAt: string
}

/** Thrown when supabase/migrations/002_request_rooms.sql hasn't been run yet. */
export class MigrationNeededError extends Error {
  constructor() {
    super('Offers and messages need a one-time database update (supabase/migrations/002_request_rooms.sql).')
    this.name = 'MigrationNeededError'
  }
}

export interface CreateConsultationInput {
  artistSlug: string
  customerName: string
  customerEmail: string
  customerPhone?: string
  tattooIdea: string
  placement?: string
  budget?: string
  preferredDate?: string
  message?: string
  referenceImageUrls?: string[]
  brief?: TattooBrief | null
}

interface ConsultationRow {
  id: string
  artist_slug: string
  customer_name: string
  customer_email: string
  customer_phone: string | null
  tattoo_idea: string
  placement: string | null
  budget: string | null
  preferred_date: string | null
  message: string | null
  reference_image_urls: string[]
  status: string
  created_at: string
  brief?: TattooBrief | null
  offer?: Offer | null
  client_decision?: 'accepted' | 'declined' | null
  deposit_state?: 'due' | 'sent' | 'received' | null
}

interface MessageRow {
  id: string
  author: 'artist' | 'client'
  body: string
  created_at: string
}

interface DbError { message: string; code?: string }

// The slice of the Supabase query builder used here. Filters chain and the
// builder is awaitable, so one recursive shape covers every call.
interface Query<T> extends PromiseLike<{ data: T[] | null; error: DbError | null }> {
  eq(col: string, val: string): Query<T>
  is(col: string, val: null): Query<T>
  select(cols?: string): Query<T>
  order(col: string, opts?: { ascending?: boolean }): Query<T>
  limit(n: number): Query<T>
  single(): PromiseLike<{ data: T | null; error: DbError | null }>
  maybeSingle(): PromiseLike<{ data: T | null; error: DbError | null }>
}

interface SupabaseClient {
  from(table: string): {
    select(cols?: string): Query<never>
    insert(row: object): Query<never>
    update(patch: object): Query<never>
    delete(): Query<never>
  }
}

// PostgREST and Postgres codes for "that column or table doesn't exist".
function isMissingSchema(error: DbError | null): boolean {
  return Boolean(error?.code && ['PGRST204', 'PGRST205', '42703', '42P01'].includes(error.code))
}

function check(error: DbError | null): void {
  if (!error) return
  throw isMissingSchema(error) ? new MigrationNeededError() : new Error(error.message)
}

function toConsultation(row: ConsultationRow): Consultation {
  return {
    id: row.id,
    artistSlug: row.artist_slug,
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    customerPhone: row.customer_phone,
    tattooIdea: row.tattoo_idea,
    placement: row.placement,
    budget: row.budget,
    preferredDate: row.preferred_date,
    message: row.message,
    referenceImageUrls: row.reference_image_urls ?? [],
    status: row.status as ConsultationStatus,
    createdAt: row.created_at,
    brief: row.brief ?? null,
    offer: row.offer ?? null,
    clientDecision: row.client_decision ?? null,
    depositState: row.deposit_state ?? null,
  }
}

function toMessage(row: MessageRow): ConsultationMessage {
  return { id: row.id, author: row.author, body: row.body, createdAt: row.created_at }
}

export class ConsultationService {
  constructor(private readonly db: SupabaseClient) {}

  async list(artistSlug: string): Promise<Consultation[]> {
    const { data, error } = await this.db
      .from('consultations')
      .select('*')
      .eq('artist_slug', artistSlug)
      .order('created_at', { ascending: false })

    if (error) throw new Error(error.message)
    return ((data ?? []) as ConsultationRow[]).map(toConsultation)
  }

  /** Pass artistSlug to scope the lookup to one artist's own requests. */
  async get(id: string, artistSlug?: string): Promise<Consultation | null> {
    let query = this.db.from('consultations').select('*').eq('id', id)
    if (artistSlug) query = query.eq('artist_slug', artistSlug)
    const { data, error } = await query.maybeSingle()
    if (error) throw new Error(error.message)
    return data ? toConsultation(data as ConsultationRow) : null
  }

  async create(input: CreateConsultationInput): Promise<Consultation> {
    const row = {
      artist_slug: input.artistSlug,
      customer_name: input.customerName,
      customer_email: input.customerEmail,
      customer_phone: input.customerPhone ?? null,
      tattoo_idea: input.tattooIdea,
      placement: input.placement ?? null,
      budget: input.budget ?? null,
      preferred_date: input.preferredDate ?? null,
      message: input.message ?? null,
      reference_image_urls: input.referenceImageUrls ?? [],
    }
    const insert = (values: object) =>
      this.db.from('consultations').insert(values).select().single()

    let { data, error } = await insert(input.brief ? { ...row, brief: input.brief } : row)
    // Never lose a request because the brief column isn't there yet.
    if (input.brief && isMissingSchema(error)) ({ data, error } = await insert(row))

    if (error) throw new Error(error.message)
    if (!data) throw new Error('No data returned from insert')
    return toConsultation(data as ConsultationRow)
  }

  // Every write is scoped by artist_slug: a valid session for one artist must
  // never reach another artist's clients, even with a known id.
  async updateStatus(id: string, artistSlug: string, status: ConsultationStatus): Promise<void> {
    const { error } = await this.db
      .from('consultations')
      .update({ status })
      .eq('id', id)
      .eq('artist_slug', artistSlug)

    if (error) throw new Error(error.message)
  }

  async delete(id: string, artistSlug: string): Promise<void> {
    const { error } = await this.db
      .from('consultations')
      .delete()
      .eq('id', id)
      .eq('artist_slug', artistSlug)

    if (error) throw new Error(error.message)
  }

  /** Send (or revise) an offer. A new offer always needs a fresh answer. */
  async sendOffer(id: string, artistSlug: string, offer: Offer): Promise<void> {
    const { error } = await this.db
      .from('consultations')
      .update({ status: 'approved', offer, client_decision: null, deposit_state: null })
      .eq('id', id)
      .eq('artist_slug', artistSlug)
    check(error)
  }

  /**
   * Record the client's answer. Returns false when it no longer applies: already
   * answered, or the artist revised the offer after this page was loaded.
   */
  async decide(
    id: string,
    offerSentAt: string,
    decision: 'accepted' | 'declined',
    next: { status: ConsultationStatus; depositState: 'due' | null },
  ): Promise<boolean> {
    const { data, error } = await this.db
      .from('consultations')
      .update({ client_decision: decision, status: next.status, deposit_state: next.depositState })
      .eq('id', id)
      .eq('status', 'approved')
      .eq('offer->>sentAt', offerSentAt)
      .is('client_decision', null)
      .select('id')
    check(error)
    return (data ?? []).length > 0
  }

  async markDepositSent(id: string): Promise<boolean> {
    const { data, error } = await this.db
      .from('consultations')
      .update({ deposit_state: 'sent' })
      .eq('id', id)
      .eq('status', 'approved')
      .eq('deposit_state', 'due')
      .select('id')
    check(error)
    return (data ?? []).length > 0
  }

  async confirmDeposit(id: string, artistSlug: string): Promise<boolean> {
    const { data, error } = await this.db
      .from('consultations')
      .update({ deposit_state: 'received', status: 'confirmed' })
      .eq('id', id)
      .eq('artist_slug', artistSlug)
      .eq('status', 'approved')
      .eq('client_decision', 'accepted')
      .select('id')
    check(error)
    return (data ?? []).length > 0
  }

  /** Empty before the migration, so a request room still opens. */
  async messages(consultationId: string): Promise<ConsultationMessage[]> {
    const { data, error } = await this.db
      .from('consultation_messages')
      .select('*')
      .eq('consultation_id', consultationId)
      .order('created_at', { ascending: true })
    if (isMissingSchema(error)) return []
    check(error)
    return ((data ?? []) as MessageRow[]).map(toMessage)
  }

  async addMessage(
    consultationId: string,
    author: 'artist' | 'client',
    body: string,
  ): Promise<ConsultationMessage> {
    const { data, error } = await this.db
      .from('consultation_messages')
      .insert({ consultation_id: consultationId, author, body })
      .select()
      .single()
    check(error)
    if (!data) throw new Error('No data returned from insert')
    return toMessage(data as MessageRow)
  }
}
