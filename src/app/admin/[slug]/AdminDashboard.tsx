'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import type { PricingTier } from '@/lib/mock-artists'
import type { Slot } from '@/services/slot-service'
import { RequestInbox } from '../../inbox/RequestInbox'

type Tab = 'requests' | 'availability'

const MONTH_NAMES = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
]
const DAY_LABELS = ['Su','Mo','Tu','We','Th','Fr','Sa']

// ── Month Calendar ───────────────────────────────────────────────────────────

function MonthCalendar({
  year,
  month,
  savedDates,   // dates confirmed in DB
  draftOpen,    // user's current selection (unsaved)
  onToggle,
}: {
  year: number
  month: number
  savedDates: Map<string, string>
  draftOpen: Set<string>
  onToggle: (date: string) => void
}) {
  const todayMidnight = new Date()
  todayMidnight.setHours(0, 0, 0, 0)

  const firstDow    = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  return (
    <div>
      <p className="text-ink text-sm font-medium mb-4 ">
        {MONTH_NAMES[month]} {year}
      </p>

      <div className="grid grid-cols-7 mb-1">
        {DAY_LABELS.map(d => (
          <div key={d} className="text-center text-xs text-graphite py-1">{d}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-0.5">
        {Array.from({ length: firstDow }).map((_, i) => (
          <div key={`blank-${i}`} />
        ))}

        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(d => {
          const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
          const isPast     = new Date(year, month, d) < todayMidnight
          const isSelected = draftOpen.has(dateStr)
          const isSaved    = savedDates.has(dateStr)

          // Colours:
          // selected → green
          // deselected but was saved → red tint (will be removed on save)
          // neither → grey
          let cls = 'text-graphite hover:bg-sheet hover:text-ink cursor-pointer'
          if (isPast) {
            cls = 'text-graphite/40 cursor-default'
          } else if (isSelected) {
            cls = 'bg-stencil text-white font-semibold cursor-pointer'
          } else if (isSaved) {
            cls = 'bg-alarm/10 text-alarm hover:bg-alarm/10 cursor-pointer'
          }

          return (
            <button
              key={d}
              onClick={() => !isPast && onToggle(dateStr)}
              disabled={isPast}
              aria-label={dateStr}
              className={`aspect-square flex items-center justify-center rounded text-[15px] min-h-[44px] transition-all select-none ${cls}`}
            >
              {d}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ── Main Dashboard ───────────────────────────────────────────────────────────

export function AdminDashboard({ slug, artistName, pricing = [] }: {
  slug: string
  artistName?: string
  pricing?: PricingTier[]
}) {
  const router = useRouter()
  const [tab, setTab]                             = useState<Tab>('requests')
  const [slots, setSlots]                         = useState<Slot[]>([])
  const [loading, setLoading]                     = useState(true)
  const [saving, setSaving]                       = useState(false)
  // null = not yet initialised (wait for first fetch)
  const [draftOpen, setDraftOpen]                 = useState<Set<string> | null>(null)

  const fetchSlots = useCallback(async () => {
    const res = await fetch(`/api/admin/${slug}/slots`)
    if (res.ok) {
      const data = await res.json()
      const fetched: Slot[] = data.slots ?? []
      setSlots(fetched)
      // Sync draft to DB state (reset after save, initialise on first load)
      setDraftOpen(new Set(
        fetched
          .filter(s => s.status === 'AVAILABLE')
          .map(s => s.startsAt.split('T')[0])
      ))
    }
  }, [slug])

  useEffect(() => {
    setLoading(true)
    fetchSlots().finally(() => setLoading(false))
  }, [fetchSlots])

  // Saved state: dateStr → slotId
  const savedDates = new Map(
    slots
      .filter(s => s.status === 'AVAILABLE')
      .map(s => [s.startsAt.split('T')[0], s.id])
  )

  // Whether draft differs from what's in DB
  const hasChanges = draftOpen !== null && (() => {
    if (draftOpen.size !== savedDates.size) return true
    for (const d of draftOpen) if (!savedDates.has(d)) return true
    return false
  })()

  function toggleDate(dateStr: string) {
    setDraftOpen(prev => {
      const next = new Set(prev ?? savedDates.keys())
      if (next.has(dateStr)) next.delete(dateStr)
      else next.add(dateStr)
      return next
    })
  }

  async function handleSave() {
    if (!draftOpen || saving) return
    setSaving(true)
    try {
      const toCreate = [...draftOpen].filter(d => !savedDates.has(d))
      const toDelete = [...savedDates.keys()].filter(d => !draftOpen.has(d))

      await Promise.all([
        ...toCreate.map(date =>
          fetch(`/api/admin/${slug}/slots`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ date, startTime: '10:00', endTime: '18:00', slotType: 'full_day' }),
          })
        ),
        ...toDelete.map(date =>
          fetch(`/api/admin/${slug}/slots/${savedDates.get(date)}`, { method: 'DELETE' })
        ),
      ])

      await fetchSlots() // also resets draftOpen to match new DB state
    } finally {
      setSaving(false)
    }
  }

  async function handleLogout() {
    await fetch(`/api/admin/${slug}/logout`, { method: 'POST' })
    router.refresh()
  }

  // 4 months starting from today — matches client MultiMonthCalendar window
  const now = new Date()
  const months = [0, 1, 2, 3].map(offset => {
    const d = new Date(now.getFullYear(), now.getMonth() + offset, 1)
    return { year: d.getFullYear(), month: d.getMonth() }
  })

  return (
    <div className="mx-auto max-w-[1180px] px-4 pb-20 pt-8 sm:px-8 sm:pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-[clamp(2.4rem,6vw,4.5rem)] font-semibold leading-[0.9]">
          {tab === 'requests' ? 'Requests' : 'Open dates'}
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          {(['requests', 'availability'] as Tab[]).map(t => (
            <button
              key={t}
              type="button"
              aria-pressed={tab === t}
              onClick={() => setTab(t)}
              className={`btn ${tab === t ? 'btn-primary' : 'btn-line'}`}
            >
              {t === 'requests' ? 'Requests' : 'Availability'}
            </button>
          ))}
          <Link href={`/${slug}`} className="btn btn-quiet">
            {artistName ? `${artistName}'s page` : 'My page'}
          </Link>
          <button type="button" onClick={handleLogout} className="btn px-3 text-graphite hover:text-ink">
            Sign out
          </button>
        </div>
      </div>

      <div className="mt-8" hidden={tab !== 'requests'}>
        <RequestInbox
          slug={slug}
          pricing={pricing}
          openDates={[...savedDates.keys()]}
          onDateClosed={() => { void fetchSlots() }}
        />
      </div>

      {tab === 'availability' && (loading ? (
        <p role="status" className="py-16 text-graphite">Loading…</p>
      ) : (

        // ── Availability tab ───────────────────────────────────────────────
        <div className="mt-8 flex flex-col gap-8">
          {/* Legend + hint */}
          <div className="flex items-center justify-between">
            <p className="text-graphite text-xs">Tap the days you&apos;re free. Clients see them as soon as you save.</p>
            <div className="flex items-center gap-3 text-xs text-graphite">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-stencil inline-block" /> Open
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-alarm/10 inline-block" /> Removing
              </span>
            </div>
          </div>

          {/* 4 months — same rolling window clients see on /[slug] */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {months.map(({ year, month }) => (
              <MonthCalendar
                key={`${year}-${month}`}
                year={year}
                month={month}
                savedDates={savedDates}
                draftOpen={draftOpen ?? new Set(savedDates.keys())}
                onToggle={toggleDate}
              />
            ))}
          </div>

          {/* Save button — only visible when there are unsaved changes */}
          <div className={`transition-opacity duration-150 ${hasChanges ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
            <button
              onClick={handleSave}
              disabled={saving || !hasChanges}
              className="btn btn-primary w-full sm:w-auto sm:px-10"
            >
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
