'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Topbar } from '@/components/layout/Topbar'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { getSettings, saveSettings, getLeads, saveLeads, updateLead, deleteLead, deleteLeadsByStatus } from '@/lib/store'
import type { Lead, LeadStatus, AppSettings } from '@/lib/types'

// ─── Google GIS local types ───────────────────────────────────────────────────

type GISLeadsWindow = {
  google: {
    accounts: {
      oauth2: {
        initTokenClient: (config: {
          client_id: string; scope: string
          callback: (resp: { access_token?: string; expires_in?: number; error?: string }) => void
        }) => { requestAccessToken: () => void }
      }
    }
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function parseEmail(raw: string): { name: string; email: string } {
  const m = raw.match(/^(.*?)\s*<(.+?)>$/)
  if (m) return { name: m[1].trim().replace(/^"|"$/g, ''), email: m[2] }
  return { name: raw, email: raw }
}

function getHeader(headers: { name: string; value: string }[], name: string): string {
  return headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ?? ''
}

function isTokenValid(settings: AppSettings): boolean {
  if (!settings.googleAccessToken) return false
  if (!settings.googleTokenExpiry) return false
  return Date.now() < settings.googleTokenExpiry - 60_000
}

// ─── Lead status badge ────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: LeadStatus }) {
  const styles: Record<LeadStatus, string> = {
    hot: 'bg-orange-500/10 text-orange-700 border-orange-500/25',
    spam: 'bg-red-500/10 text-red-700 border-red-500/20',
    pending: 'bg-black/5 text-steel border-hairline',
  }
  const labels: Record<LeadStatus, string> = {
    hot: '🔥 Hot',
    spam: '🗑 Spam',
    pending: '· Pending',
  }
  return (
    <span className={['text-[10px] px-2 py-0.5 rounded-full border font-medium uppercase tracking-wide', styles[status]].join(' ')}>
      {labels[status]}
    </span>
  )
}

// ─── Lead card ────────────────────────────────────────────────────────────────

function LeadCard({
  lead,
  onClassify,
  onMove,
  onDelete,
  classifying,
}: {
  lead: Lead
  onClassify: (id: string) => void
  onMove: (id: string, status: LeadStatus) => void
  onDelete: (id: string) => void
  classifying: boolean
}) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.2 }}
    >
      <Card className="p-4 hover:border-black/10 transition-colors group">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <StatusBadge status={lead.status} />
              <span className="text-[11px] text-muted">
                {new Date(lead.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </span>
            </div>
            <div className="text-[13px] font-semibold text-ink truncate mb-0.5">{lead.subject || '(no subject)'}</div>
            <div className="text-[12px] text-steel mb-1">
              {lead.from}
              {lead.fromEmail !== lead.from && (
                <span className="text-muted ml-1">{'<'}{lead.fromEmail}{'>'}</span>
              )}
            </div>
            <p className="text-[12px] text-muted line-clamp-2">{lead.snippet}</p>
            {lead.aiReason && (
              <div className="mt-2 text-[11px] text-steel italic border-l-2 border-hairline pl-2">
                AI: {lead.aiReason}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
            {lead.status === 'pending' && (
              <Button size="sm" variant="secondary" onClick={() => onClassify(lead.id)} disabled={classifying}>
                {classifying ? '…' : 'Classify'}
              </Button>
            )}
            {lead.status !== 'hot' && (
              <button
                title="Mark as hot lead"
                onClick={() => onMove(lead.id, 'hot')}
                className="w-7 h-7 rounded-[6px] flex items-center justify-center text-orange-400 hover:bg-orange-500/15 transition-colors text-[14px]"
              >
                🔥
              </button>
            )}
            {lead.status !== 'spam' && (
              <button
                title="Mark as spam"
                onClick={() => onMove(lead.id, 'spam')}
                className="w-7 h-7 rounded-[6px] flex items-center justify-center text-muted hover:text-red-400 hover:bg-red-500/10 transition-colors"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="3,6 5,6 21,6" />
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  <path d="M10 11v6M14 11v6" />
                </svg>
              </button>
            )}
            {lead.status !== 'pending' && (
              <button
                title="Reset to pending"
                onClick={() => onMove(lead.id, 'pending')}
                className="w-7 h-7 rounded-[6px] flex items-center justify-center text-muted hover:text-steel hover:bg-black/5 transition-colors"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                  <path d="M3 3v5h5" />
                </svg>
              </button>
            )}
            <button
              title="Remove"
              onClick={() => onDelete(lead.id)}
              className="w-7 h-7 rounded-[6px] flex items-center justify-center text-muted hover:text-error hover:bg-error/10 transition-colors"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        </div>
      </Card>
    </motion.div>
  )
}

// ─── Connect screen ───────────────────────────────────────────────────────────

function ConnectScreen({ onConnect, needsClientId }: { onConnect: () => void; needsClientId: boolean }) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-5 p-10 text-center">
      <div className="w-16 h-16 rounded-[20px] bg-surface-raised border border-hairline flex items-center justify-center">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-steel">
          <rect x="2" y="4" width="20" height="16" rx="2" />
          <path d="m2 7 10 6 10-6" />
        </svg>
      </div>
      <div>
        <h2 className="text-[18px] font-semibold text-ink mb-1">Connect your Gmail</h2>
        <p className="text-[13px] text-steel max-w-xs">
          {needsClientId
            ? 'You need to configure a Google OAuth Client ID in Settings before connecting Gmail.'
            : 'Sign in with Google to start reading and qualifying your inbox as hot leads or spam.'}
        </p>
      </div>
      {needsClientId ? (
        <a href="/settings">
          <Button variant="secondary">Go to Settings →</Button>
        </a>
      ) : (
        <Button onClick={onConnect}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" className="mr-2">
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
          </svg>
          Connect Gmail
        </Button>
      )}
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

type Filter = 'all' | LeadStatus

export default function LeadsPage() {
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [leads, setLeads] = useState<Lead[]>([])
  const [filter, setFilter] = useState<Filter>('all')
  const [syncing, setSyncing] = useState(false)
  const [classifyingId, setClassifyingId] = useState<string | null>(null)
  const [classifyingAll, setClassifyingAll] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showBulk, setShowBulk] = useState(false)
  const gisLoaded = useRef(false)

  useEffect(() => {
    const s = getSettings()
    setSettings(s)
    setLeads(getLeads())

    // Load Google Identity Services script
    if (!gisLoaded.current && typeof window !== 'undefined') {
      const existing = document.getElementById('google-gis')
      if (!existing) {
        const script = document.createElement('script')
        script.id = 'google-gis'
        script.src = 'https://accounts.google.com/gsi/client'
        script.async = true
        script.defer = true
        document.head.appendChild(script)
      }
      gisLoaded.current = true
    }
  }, [])

  // ─── Gmail OAuth ────────────────────────────────────────────────────────────

  function handleConnect() {
    if (!settings?.googleClientId) return
    const client = (window as unknown as GISLeadsWindow).google.accounts.oauth2.initTokenClient({
      client_id: settings.googleClientId,
      scope: [
        'https://www.googleapis.com/auth/gmail.readonly',
        'https://www.googleapis.com/auth/calendar.events',
        'https://www.googleapis.com/auth/userinfo.email',
        'https://www.googleapis.com/auth/userinfo.profile',
      ].join(' '),
      callback: async (resp) => {
        if (resp.error || !resp.access_token) {
          setError(resp.error ?? 'OAuth failed')
          return
        }
        const expiry = Date.now() + (resp.expires_in ?? 3600) * 1000

        // Fetch user info
        try {
          const userRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
            headers: { Authorization: `Bearer ${resp.access_token}` },
          })
          const user = await userRes.json() as { email?: string; name?: string }
          saveSettings({
            googleAccessToken: resp.access_token,
            googleTokenExpiry: expiry,
            googleUserEmail: user.email,
            googleUserName: user.name,
          })
          setSettings(getSettings())
        } catch {
          saveSettings({ googleAccessToken: resp.access_token, googleTokenExpiry: expiry })
          setSettings(getSettings())
        }
      },
    })
    client.requestAccessToken()
  }

  // ─── Sync Gmail inbox ───────────────────────────────────────────────────────

  const syncGmail = useCallback(async () => {
    const s = getSettings()
    if (!isTokenValid(s) || !s.googleAccessToken) return
    setSyncing(true)
    setError(null)

    try {
      const token = s.googleAccessToken

      // Fetch message list
      const listRes = await fetch(
        'https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=50&labelIds=INBOX',
        { headers: { Authorization: `Bearer ${token}` } }
      )

      if (listRes.status === 401) {
        saveSettings({ googleAccessToken: undefined, googleTokenExpiry: undefined })
        setSettings(getSettings())
        setError('Gmail session expired. Please reconnect.')
        return
      }

      const listData = await listRes.json() as { messages?: { id: string; threadId: string }[] }
      const messages = listData.messages ?? []

      const existing = getLeads()
      const existingIds = new Set(existing.map((l) => l.emailId))

      // Fetch details for new messages only (batch, 20 at a time)
      const newMessages = messages.filter((m) => !existingIds.has(m.id)).slice(0, 30)

      const fetchedLeads: Lead[] = []
      for (const msg of newMessages) {
        const detailRes = await fetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`,
          { headers: { Authorization: `Bearer ${token}` } }
        )
        if (!detailRes.ok) continue
        const detail = await detailRes.json() as {
          id: string
          threadId: string
          snippet: string
          payload: { headers: { name: string; value: string }[] }
          internalDate: string
        }

        const headers = detail.payload?.headers ?? []
        const fromRaw = getHeader(headers, 'From')
        const { name: fromName, email: fromEmail } = parseEmail(fromRaw)

        fetchedLeads.push({
          id: `lead_${detail.id}`,
          emailId: detail.id,
          threadId: detail.threadId,
          from: fromName || fromEmail,
          fromEmail,
          subject: getHeader(headers, 'Subject'),
          snippet: detail.snippet ?? '',
          date: detail.internalDate
            ? new Date(Number(detail.internalDate)).toISOString()
            : new Date().toISOString(),
          status: 'pending',
        })
      }

      const merged = [...fetchedLeads, ...existing]
      saveLeads(merged)
      setLeads(merged)
    } catch (e) {
      setError(String(e))
    } finally {
      setSyncing(false)
    }
  }, [])

  // ─── AI classification ──────────────────────────────────────────────────────

  async function classifyBatch(targets: Lead[]): Promise<void> {
    const s = getSettings()
    if (!s.openrouterApiKey) {
      setError('OpenRouter API key not configured. Go to Settings.')
      return
    }

    const input = targets.map((l) => ({
      id: l.id,
      from: l.fromEmail,
      subject: l.subject,
      snippet: l.snippet,
    }))

    const res = await fetch('/api/classify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-openrouter-key': s.openrouterApiKey,
      },
      body: JSON.stringify({
        model: s.openrouterModel || 'openai/gpt-4o-mini',
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: `You are an email classifier for B2B lead qualification. Classify each email as "hot" (genuine business inquiry, potential client, partnership, important business communication) or "spam" (promotional, automated, newsletter, unsolicited marketing). Return valid JSON: {"results": [{"id": "...", "status": "hot"|"spam", "reason": "one sentence why"}]}`,
          },
          {
            role: 'user',
            content: JSON.stringify(input),
          },
        ],
        max_tokens: 1000,
      }),
    })

    if (!res.ok) {
      const err = await res.json().catch(() => ({})) as { error?: { message?: string } | string }
      const msg = typeof err.error === 'object' ? err.error?.message : String(err.error ?? 'Classification failed')
      throw new Error(msg)
    }

    const data = await res.json() as {
      choices?: Array<{ message: { content: string } }>
      error?: { message?: string }
    }

    if (data.error) {
      throw new Error(typeof data.error === 'object' ? data.error.message : String(data.error))
    }

    const raw = data.choices?.[0]?.message?.content ?? '{}'
    const parsed = JSON.parse(raw) as { results: Array<{ id: string; status: 'hot' | 'spam'; reason: string }> }

    const now = new Date().toISOString()
    for (const r of parsed.results ?? []) {
      updateLead(r.id, {
        status: r.status,
        aiReason: r.reason,
        classifiedAt: now,
      })
    }
    setLeads(getLeads())
  }

  async function handleClassifyOne(id: string) {
    setClassifyingId(id)
    setError(null)
    try {
      const lead = leads.find((l) => l.id === id)
      if (lead) await classifyBatch([lead])
    } catch (e) {
      setError(String(e))
    } finally {
      setClassifyingId(null)
    }
  }

  async function handleClassifyAll() {
    const pending = leads.filter((l) => l.status === 'pending')
    if (pending.length === 0) return
    setClassifyingAll(true)
    setError(null)
    try {
      // Process in batches of 10
      for (let i = 0; i < pending.length; i += 10) {
        await classifyBatch(pending.slice(i, i + 10))
      }
    } catch (e) {
      setError(String(e))
    } finally {
      setClassifyingAll(false)
    }
  }

  // ─── Move / delete ──────────────────────────────────────────────────────────

  function handleMove(id: string, status: LeadStatus) {
    updateLead(id, { status, aiReason: undefined, classifiedAt: status === 'pending' ? undefined : new Date().toISOString() })
    setLeads(getLeads())
  }

  function handleDelete(id: string) {
    deleteLead(id)
    setLeads(getLeads())
  }

  function handleClearSpam() {
    deleteLeadsByStatus('spam')
    setLeads(getLeads())
    setShowBulk(false)
  }

  function handleClearAll() {
    if (!confirm('Remove all leads? This cannot be undone.')) return
    saveLeads([])
    setLeads([])
    setShowBulk(false)
  }

  function handleMoveAllHotToSpam() {
    const now = new Date().toISOString()
    getLeads().filter((l) => l.status === 'hot').forEach((l) => updateLead(l.id, { status: 'spam', classifiedAt: now }))
    setLeads(getLeads())
    setShowBulk(false)
  }

  function handleMoveAllSpamToHot() {
    const now = new Date().toISOString()
    getLeads().filter((l) => l.status === 'spam').forEach((l) => updateLead(l.id, { status: 'hot', classifiedAt: now }))
    setLeads(getLeads())
    setShowBulk(false)
  }

  function handleResetAllTopending() {
    saveLeads(getLeads().map((l) => ({ ...l, status: 'pending' as LeadStatus, aiReason: undefined, classifiedAt: undefined })))
    setLeads(getLeads())
    setShowBulk(false)
  }

  // ─── Derived state ──────────────────────────────────────────────────────────

  const isAuthenticated = settings ? isTokenValid(settings) : false
  const needsClientId = !settings?.googleClientId
  const filtered = filter === 'all' ? leads : leads.filter((l) => l.status === filter)
  const pendingCount = leads.filter((l) => l.status === 'pending').length
  const hotCount = leads.filter((l) => l.status === 'hot').length
  const spamCount = leads.filter((l) => l.status === 'spam').length

  // ─── Render ─────────────────────────────────────────────────────────────────

  if (!isAuthenticated) {
    return (
      <div className="flex flex-col h-full">
        <Topbar title="Leads" />
        <ConnectScreen onConnect={handleConnect} needsClientId={needsClientId} />
      </div>
    )
  }

  return (
    <>
      <Topbar
        title="Leads"
        action={
          <div className="flex items-center gap-2">
            {settings?.googleUserEmail && (
              <span className="text-[12px] text-steel hidden sm:block">
                {settings.googleUserEmail}
              </span>
            )}
            {pendingCount > 0 && (
              <Button
                variant="secondary"
                onClick={handleClassifyAll}
                disabled={classifyingAll}
              >
                {classifyingAll ? 'Classifying…' : `Classify ${pendingCount} pending`}
              </Button>
            )}
            <Button onClick={syncGmail} disabled={syncing}>
              {syncing ? 'Syncing…' : 'Sync Inbox'}
            </Button>
          </div>
        }
      />

      <div className="flex-1 overflow-y-auto p-6">
        {/* Stats + bulk actions toggle */}
        {leads.length > 0 && (
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-5 text-[12px]">
              <span className="text-orange-700">🔥 {hotCount} hot</span>
              <span className="text-red-700">🗑 {spamCount} spam</span>
              <span className="text-muted">· {pendingCount} pending</span>
            </div>
            <button
              onClick={() => setShowBulk((v) => !v)}
              className="text-[12px] text-steel hover:text-ink transition-colors flex items-center gap-1.5"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /><circle cx="5" cy="12" r="1" />
              </svg>
              Bulk actions
            </button>
          </div>
        )}

        {/* Bulk action panel */}
        <AnimatePresence>
          {showBulk && leads.length > 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden mb-5"
            >
              <div className="rounded-[12px] border border-hairline bg-surface p-4 flex flex-wrap gap-2">
                {spamCount > 0 && (
                  <button
                    onClick={handleClearSpam}
                    className="px-3 py-1.5 rounded-[8px] text-[12px] font-medium bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-colors"
                  >
                    🗑 Clear {spamCount} spam
                  </button>
                )}
                {hotCount > 0 && (
                  <button
                    onClick={handleMoveAllHotToSpam}
                    className="px-3 py-1.5 rounded-[8px] text-[12px] font-medium bg-surface-raised text-steel border border-hairline hover:border-black/12 transition-colors"
                  >
                    Move all hot → spam
                  </button>
                )}
                {spamCount > 0 && (
                  <button
                    onClick={handleMoveAllSpamToHot}
                    className="px-3 py-1.5 rounded-[8px] text-[12px] font-medium bg-surface-raised text-steel border border-hairline hover:border-black/12 transition-colors"
                  >
                    🔥 Move all spam → hot
                  </button>
                )}
                <button
                  onClick={handleResetAllTopending}
                  className="px-3 py-1.5 rounded-[8px] text-[12px] font-medium bg-surface-raised text-steel border border-hairline hover:border-black/12 transition-colors"
                >
                  Reset all to pending
                </button>
                <button
                  onClick={handleClearAll}
                  className="px-3 py-1.5 rounded-[8px] text-[12px] font-medium bg-surface-raised text-error border border-error/20 hover:bg-error/10 transition-colors ml-auto"
                >
                  Remove all leads
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Error */}
        {error && (
          <div className="mb-4 px-4 py-3 rounded-[10px] bg-error/10 border border-error/20 text-[12px] text-error flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="text-muted hover:text-ink ml-3">✕</button>
          </div>
        )}

        {/* Filter tabs */}
        {leads.length > 0 && (
          <div className="flex gap-2 mb-5">
            {(['all', 'hot', 'spam', 'pending'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={[
                  'px-3 py-1.5 rounded-[8px] text-[12px] font-medium transition-colors capitalize',
                  filter === f ? 'bg-primary text-canvas' : 'bg-surface text-steel hover:bg-surface-raised',
                ].join(' ')}
              >
                {f}
              </button>
            ))}
          </div>
        )}

        {/* Empty state */}
        {leads.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <p className="text-[13px] text-muted mb-4">No emails synced yet</p>
            <Button onClick={syncGmail} disabled={syncing}>
              {syncing ? 'Syncing…' : 'Sync Inbox Now'}
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20 text-[13px] text-muted">No {filter} leads</div>
        ) : (
          <AnimatePresence mode="popLayout">
            <div className="space-y-2">
              {filtered.map((lead) => (
                <LeadCard
                  key={lead.id}
                  lead={lead}
                  onClassify={handleClassifyOne}
                  onMove={handleMove}
                  onDelete={handleDelete}
                  classifying={classifyingId === lead.id}
                />
              ))}
            </div>
          </AnimatePresence>
        )}
      </div>
    </>
  )
}
