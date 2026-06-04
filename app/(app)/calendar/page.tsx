'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  CalendarDays, Plus, RefreshCw, ChevronLeft, ChevronRight,
  Clock, MapPin, Users, ExternalLink, AlertCircle, X,
} from 'lucide-react'
import { Topbar } from '@/components/layout/Topbar'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { cn } from '@/lib/utils'
import { getSettings, saveSettings, getCalendarEvents, saveCalendarEvents } from '@/lib/store'
import type { CalendarEvent, AppSettings } from '@/lib/types'

// ─── Google GIS (use type assertion on window) ────────────────────────────────

type GISTokenClient = { requestAccessToken: () => void }
type GISWindow = {
  google: { accounts: { oauth2: { initTokenClient: (cfg: { client_id: string; scope: string; callback: (r: { access_token?: string; expires_in?: number; error?: string }) => void }) => GISTokenClient } } }
}

const GOOGLE_SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
].join(' ')

// ─── Helpers ──────────────────────────────────────────────────────────────────

function groupByDate(events: CalendarEvent[]): Map<string, CalendarEvent[]> {
  const map = new Map<string, CalendarEvent[]>()
  for (const e of events) {
    const key = (e.start ?? '').split('T')[0]
    if (key) { if (!map.has(key)) map.set(key, []); map.get(key)!.push(e) }
  }
  return map
}

function formatDate(iso: string): string {
  const d = new Date(iso + (iso.length === 10 ? 'T00:00:00' : ''))
  const today    = new Date(); today.setHours(0, 0, 0, 0)
  const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1)
  d.setHours(0, 0, 0, 0)
  if (d.getTime() === today.getTime()) return 'Today'
  if (d.getTime() === tomorrow.getTime()) return 'Tomorrow'
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
}

function formatRange(start: string, end: string, allDay?: boolean): string {
  if (allDay || start.length === 10) return 'All day'
  const fmt = (s: string) => new Date(s).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return `${fmt(start)} – ${fmt(end)}`
}

function isInsufficientScope(msg: string) {
  return msg.toLowerCase().includes('scope') || msg.toLowerCase().includes('permission') || msg.includes('403')
}

// ─── Google Calendar API ──────────────────────────────────────────────────────

async function fetchGoogleEvents(token: string, monthDate: Date): Promise<CalendarEvent[]> {
  const timeMin = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1).toISOString()
  const timeMax = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1 + 1, 0, 23, 59, 59).toISOString()

  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(timeMin)}&timeMax=${encodeURIComponent(timeMax)}&singleEvents=true&orderBy=startTime&maxResults=100`,
    { headers: { Authorization: `Bearer ${token}` } },
  )

  if (res.status === 401) {
    saveSettings({ googleAccessToken: undefined, googleTokenExpiry: undefined })
    throw Object.assign(new Error('Google session expired — reconnect below'), { code: 'EXPIRED' })
  }
  if (!res.ok) {
    const err = await res.json() as { error?: { message?: string; status?: string } }
    const msg = err.error?.message ?? `Calendar API error (${res.status})`
    throw Object.assign(new Error(msg), { code: res.status === 403 ? 'SCOPE' : 'API' })
  }

  type GItem = {
    id: string; summary?: string; description?: string; location?: string
    start: { dateTime?: string; date?: string }; end: { dateTime?: string; date?: string }
    attendees?: { email: string }[]; htmlLink?: string
  }
  const data = await res.json() as { items?: GItem[] }
  return (data.items ?? []).map((e): CalendarEvent => ({
    id: e.id, title: e.summary ?? '(no title)',
    description: e.description, location: e.location,
    start:     e.start.dateTime ?? e.start.date ?? '',
    end:       e.end.dateTime   ?? e.end.date   ?? '',
    allDay:    !e.start.dateTime,
    attendees: (e.attendees ?? []).map((a) => a.email),
    htmlLink:  e.htmlLink,
  }))
}

async function createGoogleEvent(token: string, form: EventForm): Promise<CalendarEvent> {
  const tz      = Intl.DateTimeFormat().resolvedOptions().timeZone
  const startDt = new Date(`${form.date}T${form.startTime}`)
  const endDt   = new Date(`${form.date}T${form.endTime}`)

  const body = {
    summary:     form.title,
    description: form.description || undefined,
    location:    form.location    || undefined,
    start: form.allDay ? { date: form.date } : { dateTime: startDt.toISOString(), timeZone: tz },
    end:   form.allDay ? { date: form.date } : { dateTime: endDt.toISOString(),   timeZone: tz },
    attendees: form.attendees.split(',').map((s) => s.trim()).filter(Boolean).map((email) => ({ email })),
  }

  const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

  if (!res.ok) {
    const err = await res.json() as { error?: { message?: string } }
    throw new Error(err.error?.message ?? 'Failed to create event')
  }

  type GItem = {
    id: string; summary?: string; description?: string; location?: string
    start: { dateTime?: string; date?: string }; end: { dateTime?: string; date?: string }
    attendees?: { email: string }[]; htmlLink?: string
  }
  const e = await res.json() as GItem
  return {
    id: e.id, title: e.summary ?? '(no title)', description: e.description, location: e.location,
    start: e.start.dateTime ?? e.start.date ?? '', end: e.end.dateTime ?? e.end.date ?? '',
    allDay: !e.start.dateTime, attendees: (e.attendees ?? []).map((a) => a.email), htmlLink: e.htmlLink,
  }
}

// ─── Create event modal ───────────────────────────────────────────────────────

interface EventForm {
  title: string; date: string; startTime: string; endTime: string
  allDay: boolean; description: string; location: string; attendees: string
}

function blankForm(): EventForm {
  return {
    title: '', date: new Date().toISOString().split('T')[0],
    startTime: '10:00', endTime: '11:00',
    allDay: false, description: '', location: '', attendees: '',
  }
}

function CreateEventModal({ open, onClose, onCreated }: {
  open: boolean; onClose: () => void; onCreated: (e: CalendarEvent) => void
}) {
  const [form, setForm]     = useState<EventForm>(blankForm)
  const [saving, setSaving] = useState(false)
  const [err, setErr]       = useState<string | null>(null)

  useEffect(() => { if (open) { setForm(blankForm()); setErr(null) } }, [open])

  function set<K extends keyof EventForm>(k: K, v: EventForm[K]) {
    setForm((f) => ({ ...f, [k]: v }))
  }

  async function submit() {
    if (!form.title.trim()) return
    const s = getSettings()
    if (!s.googleAccessToken) { setErr('Google not connected'); return }
    setSaving(true); setErr(null)
    try {
      const event = await createGoogleEvent(s.googleAccessToken, form)
      onCreated(event); onClose()
    } catch (e) { setErr(String(e)) }
    finally { setSaving(false) }
  }

  return (
    <Modal open={open} onClose={onClose} title="New Event" size="md">
      <div className="space-y-4">
        <Input label="Title" placeholder="Team Standup" value={form.title} onChange={(e) => set('title', e.target.value)} />

        <div className="flex items-center gap-2">
          <input type="checkbox" id="allday" checked={form.allDay} onChange={(e) => set('allDay', e.target.checked)} className="accent-white" />
          <label htmlFor="allday" className="text-[12px] text-steel cursor-pointer select-none">All day</label>
        </div>

        <div className={cn('grid gap-3', form.allDay ? 'grid-cols-1' : 'grid-cols-3')}>
          <Input label="Date" type="date" value={form.date} onChange={(e) => set('date', e.target.value)} />
          {!form.allDay && (
            <>
              <Input label="Start" type="time" value={form.startTime} onChange={(e) => set('startTime', e.target.value)} />
              <Input label="End"   type="time" value={form.endTime}   onChange={(e) => set('endTime', e.target.value)} />
            </>
          )}
        </div>

        <Input label="Location"    placeholder="Google Meet, Room 3A…"       value={form.location}    onChange={(e) => set('location', e.target.value)} />
        <Input label="Attendees"   placeholder="alice@co.com, bob@co.com"    value={form.attendees}   onChange={(e) => set('attendees', e.target.value)} />
        <Input label="Description" placeholder="Agenda, notes…"              value={form.description} onChange={(e) => set('description', e.target.value)} />

        {err && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-[8px] bg-error/10 border border-error/20 text-[12px] text-error">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />{err}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={saving} disabled={!form.title.trim()}>Create Event</Button>
        </div>
      </div>
    </Modal>
  )
}

// ─── Event card ───────────────────────────────────────────────────────────────

function EventCard({ event }: { event: CalendarEvent }) {
  return (
    <motion.div layout initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }}
      className="flex gap-3 p-3 rounded-[10px] border border-hairline bg-surface-raised hover:border-black/12 transition-colors group"
    >
      <div className="flex flex-col items-center shrink-0 pt-1">
        <div className="w-0.5 h-full min-h-[32px] rounded-full bg-primary/40 group-hover:bg-primary transition-colors" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2 mb-1">
          <span className="text-[13px] font-semibold text-ink">{event.title}</span>
          {event.htmlLink && (
            <a href={event.htmlLink} target="_blank" rel="noopener noreferrer"
              className="opacity-0 group-hover:opacity-100 transition-opacity text-muted hover:text-ink shrink-0">
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-0.5">
          <span className="flex items-center gap-1 text-[11px] text-steel">
            <Clock className="w-3 h-3" />{formatRange(event.start, event.end, event.allDay)}
          </span>
          {event.location && (
            <span className="flex items-center gap-1 text-[11px] text-muted">
              <MapPin className="w-3 h-3" /><span className="truncate max-w-[200px]">{event.location}</span>
            </span>
          )}
          {(event.attendees?.length ?? 0) > 0 && (
            <span className="flex items-center gap-1 text-[11px] text-muted">
              <Users className="w-3 h-3" />{event.attendees!.length} attendee{event.attendees!.length > 1 ? 's' : ''}
            </span>
          )}
        </div>
        {event.description && (
          <p className="mt-1.5 text-[11px] text-muted line-clamp-2">{event.description}</p>
        )}
      </div>
    </motion.div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function CalendarPage() {
  const [events, setEvents]           = useState<CalendarEvent[]>([])
  const [loading, setLoading]         = useState(false)
  const [error, setError]             = useState<string | null>(null)
  const [errorCode, setErrorCode]     = useState<string | null>(null)
  const [showCreate, setShowCreate]   = useState(false)
  const [viewMonth, setViewMonth]     = useState(() => new Date())
  const [settings, setSettings]       = useState<AppSettings | null>(null)
  const [authenticated, setAuthenticated] = useState(false)
  const [connecting, setConnecting]   = useState(false)
  const gisRef = useRef(false)

  // Hydration-safe: read localStorage only after mount
  useEffect(() => {
    const s = getSettings()
    setSettings(s)
    const valid = !!(s.googleAccessToken && s.googleTokenExpiry && Date.now() < s.googleTokenExpiry - 60_000)
    setAuthenticated(valid)

    const cached = getCalendarEvents()
    if (cached.length) setEvents(cached)

    // Load GIS script for reconnect flow
    if (!gisRef.current) {
      gisRef.current = true
      if (!document.getElementById('google-gis')) {
        const script = document.createElement('script')
        script.id = 'google-gis'; script.src = 'https://accounts.google.com/gsi/client'
        script.async = true; script.defer = true
        document.head.appendChild(script)
      }
    }
  }, [])

  // ─── Sync ──────────────────────────────────────────────────────────────────

  const sync = useCallback(async (overrideToken?: string) => {
    const s = getSettings()
    const token = overrideToken ?? s.googleAccessToken
    if (!token) return
    setLoading(true); setError(null); setErrorCode(null)
    try {
      const fetched = await fetchGoogleEvents(token, viewMonth)
      saveCalendarEvents(fetched)
      setEvents(fetched)
    } catch (e: unknown) {
      const err = e as Error & { code?: string }
      setError(err.message ?? String(e))
      setErrorCode(err.code ?? null)
    }
    finally { setLoading(false) }
  }, [viewMonth])

  useEffect(() => {
    if (authenticated) sync()
  }, [authenticated, viewMonth, sync])

  // ─── Google OAuth (reconnect with calendar scope) ─────────────────────────

  function handleConnect() {
    const s = getSettings()
    if (!s.googleClientId) return
    setConnecting(true)
    const client = (window as unknown as GISWindow).google.accounts.oauth2.initTokenClient({
      client_id: s.googleClientId,
      scope: GOOGLE_SCOPES,
      callback: async (resp) => {
        setConnecting(false)
        if (!resp.access_token) { setError(resp.error ?? 'OAuth failed'); return }
        const expiry = Date.now() + (resp.expires_in ?? 3600) * 1000
        try {
          const userRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
            headers: { Authorization: `Bearer ${resp.access_token}` },
          })
          const user = await userRes.json() as { email?: string; name?: string }
          saveSettings({ googleAccessToken: resp.access_token, googleTokenExpiry: expiry, googleUserEmail: user.email, googleUserName: user.name })
        } catch {
          saveSettings({ googleAccessToken: resp.access_token, googleTokenExpiry: expiry })
        }
        const updated = getSettings()
        setSettings(updated)
        setAuthenticated(true)
        setError(null); setErrorCode(null)
        sync(resp.access_token)
      },
    })
    client.requestAccessToken()
  }

  function handleCreated(e: CalendarEvent) {
    const next = [...events, e].sort((a, b) => (a.start ?? '').localeCompare(b.start ?? ''))
    setEvents(next); saveCalendarEvents(next)
  }

  function prevMonth() { setViewMonth((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1)) }
  function nextMonth() { setViewMonth((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1)) }

  const grouped    = groupByDate(events)
  const sortedDays = Array.from(grouped.keys()).sort()
  const needsScope = errorCode === 'SCOPE' || (!!error && isInsufficientScope(error))
  const noClientId = !settings?.googleClientId

  // ── Not connected or insufficient scope ─────────────────────────────────────

  if (!authenticated || needsScope) {
    return (
      <>
        <Topbar title="Calendar" />
        <div className="flex-1 flex flex-col items-center justify-center gap-5 p-10 text-center">
          <div className="w-16 h-16 rounded-[20px] bg-surface-raised border border-hairline flex items-center justify-center">
            <CalendarDays className="w-7 h-7 text-steel" />
          </div>
          <div>
            <h2 className="text-[18px] font-semibold text-ink mb-1">
              {needsScope ? 'Grant Calendar Access' : 'Connect Google Calendar'}
            </h2>
            <p className="text-[13px] text-muted max-w-sm">
              {needsScope
                ? 'Your current Google session lacks calendar permission. Click below to reconnect and grant access.'
                : noClientId
                  ? 'Configure your Google OAuth Client ID in Settings first, then connect here.'
                  : 'Sign in with Google to read and create calendar events.'}
            </p>
            {error && !needsScope && (
              <p className="text-[12px] text-error mt-2">{error}</p>
            )}
          </div>
          {noClientId ? (
            <a href="/settings"><Button variant="secondary">Go to Settings →</Button></a>
          ) : (
            <Button onClick={handleConnect} loading={connecting} disabled={noClientId}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" className="mr-1">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              {needsScope ? 'Reconnect Google' : 'Connect Google Calendar'}
            </Button>
          )}
        </div>
      </>
    )
  }

  return (
    <>
      <Topbar
        title="Calendar"
        action={
          <div className="flex items-center gap-2">
            {settings?.googleUserEmail && (
              <span className="text-[11px] text-muted hidden sm:block">{settings.googleUserEmail}</span>
            )}
            <Button variant="secondary" size="sm" onClick={() => sync()} disabled={loading}>
              <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
              {loading ? 'Syncing…' : 'Sync'}
            </Button>
            <Button size="sm" onClick={() => setShowCreate(true)}>
              <Plus className="w-3.5 h-3.5" /> New Event
            </Button>
          </div>
        }
      />

      <div className="flex-1 overflow-y-auto p-6">
        {/* Month nav */}
        <div className="flex items-center gap-3 mb-6">
          <button onClick={prevMonth} className="p-1.5 rounded-[6px] text-muted hover:text-ink hover:bg-black/5 transition-colors">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-[15px] font-semibold text-ink min-w-[160px] text-center">
            {viewMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </span>
          <button onClick={nextMonth} className="p-1.5 rounded-[6px] text-muted hover:text-ink hover:bg-black/5 transition-colors">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Error */}
        {error && !needsScope && (
          <div className="mb-4 flex items-center gap-2 px-4 py-3 rounded-[10px] bg-error/10 border border-error/20 text-[12px] text-error">
            <AlertCircle className="w-4 h-4 shrink-0" />{error}
            <button onClick={() => setError(null)} className="ml-auto text-muted hover:text-ink">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Event list */}
        {sortedDays.length === 0 && !loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <CalendarDays className="w-10 h-10 text-muted mb-3" />
            <p className="text-[13px] text-muted mb-4">No events this month</p>
            <Button size="sm" onClick={() => setShowCreate(true)}>
              <Plus className="w-3.5 h-3.5" /> Create Event
            </Button>
          </div>
        ) : (
          <div className="space-y-7 max-w-2xl">
            {sortedDays.map((day) => (
              <section key={day}>
                <div className="flex items-center gap-3 mb-3">
                  <h2 className={cn(
                    'text-[11px] font-semibold uppercase tracking-widest',
                    day === new Date().toISOString().split('T')[0] ? 'text-primary' : 'text-steel',
                  )}>
                    {formatDate(day)}
                  </h2>
                  <div className="flex-1 h-px bg-hairline" />
                  <span className="text-[10px] text-muted">
                    {grouped.get(day)!.length} event{grouped.get(day)!.length > 1 ? 's' : ''}
                  </span>
                </div>
                <div className="space-y-2">
                  <AnimatePresence>
                    {grouped.get(day)!.map((e) => <EventCard key={e.id} event={e} />)}
                  </AnimatePresence>
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      <CreateEventModal open={showCreate} onClose={() => setShowCreate(false)} onCreated={handleCreated} />
    </>
  )
}
