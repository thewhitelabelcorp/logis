'use client'

import { useEffect, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Topbar } from '@/components/layout/Topbar'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { getIntegrations, connectIntegration, disconnectIntegration } from '@/lib/store'
import type { Integration, IntegrationCategory, IntegrationStatus } from '@/lib/types'

// ─── Config fields per integration ──────────────────────────────────────────

const CONFIG_FIELDS: Record<string, { key: string; label: string; placeholder: string; secret?: boolean }[]> = {
  google_drive:     [{ key: 'client_id', label: 'Client ID', placeholder: 'xxx.apps.googleusercontent.com' }, { key: 'client_secret', label: 'Client Secret', placeholder: 'GOCSPX-...', secret: true }],
  google_calendar:  [{ key: 'client_id', label: 'Client ID', placeholder: 'xxx.apps.googleusercontent.com' }, { key: 'client_secret', label: 'Client Secret', placeholder: 'GOCSPX-...', secret: true }],
  google_analytics: [{ key: 'property_id', label: 'GA4 Property ID', placeholder: 'G-XXXXXXXXXX' }, { key: 'api_secret', label: 'API Secret', placeholder: '', secret: true }],
  linkedin:         [{ key: 'client_id', label: 'Client ID', placeholder: '77xxxxxx' }, { key: 'client_secret', label: 'Client Secret', placeholder: '', secret: true }],
  x_twitter:        [{ key: 'api_key', label: 'API Key', placeholder: '' }, { key: 'api_secret', label: 'API Secret', placeholder: '', secret: true }, { key: 'bearer_token', label: 'Bearer Token', placeholder: '', secret: true }],
  instagram:        [{ key: 'access_token', label: 'Access Token', placeholder: 'Meta Graph API token', secret: true }, { key: 'business_account_id', label: 'Business Account ID', placeholder: '' }],
  sendgrid:         [{ key: 'api_key', label: 'API Key', placeholder: 'SG.xxxxxxxx', secret: true }, { key: 'from_email', label: 'From Email', placeholder: 'noreply@company.com' }],
  resend:           [{ key: 'api_key', label: 'API Key', placeholder: 're_xxxxxxxx', secret: true }, { key: 'from_email', label: 'From Email', placeholder: 'noreply@company.com' }],
  anthropic:        [{ key: 'api_key', label: 'API Key', placeholder: 'sk-ant-...', secret: true }],
  openai:           [{ key: 'api_key', label: 'API Key', placeholder: 'sk-...', secret: true }, { key: 'org_id', label: 'Org ID (optional)', placeholder: 'org-...' }],
}

// ─── Icons ───────────────────────────────────────────────────────────────────

const ICONS: Record<string, React.ReactNode> = {
  google_drive: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
      <path d="M6.6 2 2 10.4l4.4 7.6H11L6.6 10.4 11 2zm10.8 0L13 10.4l4.4 7.6H22l-4.4-7.6L22 2zm-5.4 9L9.6 18l2.4 4h4.8l2.4-4-2.4-7z" />
    </svg>
  ),
  google_calendar: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
      <path d="M19 3h-1V1h-2v2H8V1H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 16H5V8h14v11z" />
      <path d="M7 10h5v5H7z" />
    </svg>
  ),
  google_analytics: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
      <path d="M22 21H2V3h2v16h2v-9h4v9h2V7h4v14h2v-5h4v5z" />
    </svg>
  ),
  linkedin: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
    </svg>
  ),
  x_twitter: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  ),
  instagram: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z" />
    </svg>
  ),
  sendgrid: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
      <path d="M8 0H0v8h8V0zM0 8v8h8v-8H0zm8 8v8h8v-8H8zM16 0v8h8V0h-8z" />
    </svg>
  ),
  resend: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
      <path d="M2 7a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7zm2 0v.511l8 5.333 8-5.333V7H4zm16 2.155-7.4 4.934a1 1 0 0 1-1.2 0L4 9.155V17h16V9.155z" />
    </svg>
  ),
  anthropic: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
      <path d="M13.827 3.52h3.603L24 20.48h-3.603l-6.57-16.96zm-7.258 0h3.767L16.906 20.48h-3.674l-1.343-3.461H5.017l-1.344 3.46H0L6.57 3.522zm4.132 9.959L8.453 7.687 6.205 13.48h4.496z" />
    </svg>
  ),
  openai: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
      <path d="M22.282 9.821a5.985 5.985 0 0 0-.516-4.91 6.046 6.046 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a5.985 5.985 0 0 0-3.998 2.9 6.046 6.046 0 0 0 .743 7.097 5.98 5.98 0 0 0 .51 4.911 6.051 6.051 0 0 0 6.515 2.9A5.985 5.985 0 0 0 13.26 24a6.056 6.056 0 0 0 5.772-4.206 5.99 5.99 0 0 0 3.997-2.9 6.056 6.056 0 0 0-.747-7.073zM13.26 22.43a4.476 4.476 0 0 1-2.876-1.04l.141-.081 4.779-2.758a.795.795 0 0 0 .392-.681v-6.737l2.02 1.168a.071.071 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494zM3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085 4.783 2.759a.771.771 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.033.062L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646zM2.34 7.896a4.485 4.485 0 0 1 2.366-1.973V11.6a.766.766 0 0 0 .388.676l5.815 3.355-2.02 1.168a.076.076 0 0 1-.071 0l-4.83-2.786A4.504 4.504 0 0 1 2.34 7.872zm16.597 3.855-5.833-3.387 2.019-1.168a.076.076 0 0 1 .071 0l4.83 2.791a4.494 4.494 0 0 1-.676 8.105v-5.678a.79.79 0 0 0-.41-.663zm2.01-3.023-.141-.085-4.774-2.782a.776.776 0 0 0-.785 0L9.409 9.23V6.897a.066.066 0 0 1 .028-.061l4.83-2.787a4.5 4.5 0 0 1 6.68 4.66zm-12.64 4.135-2.02-1.164a.08.08 0 0 1-.038-.057V6.075a4.5 4.5 0 0 1 7.375-3.453l-.142.08-4.778 2.758a.795.795 0 0 0-.393.681zm1.097-2.365 2.602-1.5 2.607 1.5v2.999l-2.597 1.5-2.607-1.5z" />
    </svg>
  ),
}

const CATEGORY_LABELS: Record<IntegrationCategory, string> = {
  google: 'Google Workspace',
  social: 'Social Media',
  email: 'Email Marketing',
  ai: 'AI Providers',
}

const STATUS_DOT: Record<IntegrationStatus, string> = {
  connected: 'bg-green-400',
  disconnected: 'bg-white/20',
  degraded: 'bg-yellow-400',
}

// ─── Connect modal ────────────────────────────────────────────────────────────

function ConnectModal({
  integration,
  onClose,
  onConnected,
}: {
  integration: Integration
  onClose: () => void
  onConnected: () => void
}) {
  const fields = CONFIG_FIELDS[integration.id] ?? []
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(fields.map((f) => [f.key, integration.config[f.key] ?? '']))
  )

  function submit() {
    connectIntegration(integration.id, values)
    onConnected()
    onClose()
  }

  const allFilled = fields.every((f) => values[f.key]?.trim())

  return (
    <Modal open onClose={onClose} title={`Connect ${integration.name}`} size="sm">
      <div className="space-y-4">
        {fields.length === 0 ? (
          <p className="text-[13px] text-steel">No configuration required.</p>
        ) : (
          fields.map((f) => (
            <Input
              key={f.key}
              label={f.label}
              type={f.secret ? 'password' : 'text'}
              placeholder={f.placeholder}
              value={values[f.key] ?? ''}
              onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
            />
          ))
        )}
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={fields.length > 0 && !allFilled}>Connect</Button>
        </div>
      </div>
    </Modal>
  )
}

// ─── Integration card ─────────────────────────────────────────────────────────

function IntegrationCard({
  integration,
  onConnect,
  onDisconnect,
}: {
  integration: Integration
  onConnect: (i: Integration) => void
  onDisconnect: (id: string) => void
}) {
  const connected = integration.status === 'connected'
  const degraded = integration.status === 'degraded'

  return (
    <motion.div
      layout
      className="flex items-center justify-between p-4 rounded-[12px] border border-hairline bg-surface-raised hover:border-white/20 transition-colors"
    >
      <div className="flex items-center gap-4">
        <div className="w-10 h-10 rounded-[10px] bg-white/5 border border-hairline flex items-center justify-center text-ink shrink-0">
          {ICONS[integration.id] ?? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 8v4M12 16h.01" />
            </svg>
          )}
        </div>
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <span className="text-[14px] font-semibold text-ink">{integration.name}</span>
            <span className={['w-1.5 h-1.5 rounded-full', STATUS_DOT[integration.status]].join(' ')} />
          </div>
          <div className="text-[11px] text-steel">
            {connected
              ? `Connected ${integration.connectedAt ? new Date(integration.connectedAt).toLocaleDateString() : ''}`
              : degraded
                ? integration.errorMessage ?? 'Connection degraded'
                : 'Not connected'}
          </div>
          {connected && integration.lastSyncAt && (
            <div className="text-[10px] text-muted mt-0.5">
              Last sync {new Date(integration.lastSyncAt).toLocaleString()}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {connected && (
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-green-500/15 text-green-300 border border-green-500/20 font-medium uppercase tracking-wide">
            Active
          </span>
        )}
        {connected ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onDisconnect(integration.id)}
            className="text-error hover:text-error"
          >
            Disconnect
          </Button>
        ) : (
          <Button size="sm" onClick={() => onConnect(integration)}>
            Connect
          </Button>
        )}
      </div>
    </motion.div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function IntegrationsPage() {
  const [integrations, setIntegrations] = useState<Integration[]>([])
  const [connecting, setConnecting] = useState<Integration | null>(null)

  const refresh = useCallback(() => setIntegrations(getIntegrations()), [])
  useEffect(() => { refresh() }, [refresh])

  function handleDisconnect(id: string) {
    if (!confirm('Disconnect this integration?')) return
    disconnectIntegration(id)
    refresh()
  }

  const categories: IntegrationCategory[] = ['google', 'social', 'email', 'ai']
  const connectedCount = integrations.filter((i) => i.status === 'connected').length

  return (
    <>
      <Topbar title="Integrations" />
      <div className="flex-1 overflow-y-auto p-6 space-y-8">
        {/* Summary */}
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-green-400" />
            <span className="text-[13px] text-steel">
              {connectedCount} of {integrations.length} connected
            </span>
          </div>
          <div className="flex-1 h-px bg-hairline" />
        </div>

        {/* Categories */}
        {categories.map((cat) => {
          const items = integrations.filter((i) => i.category === cat)
          return (
            <motion.section
              key={cat}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
            >
              <div className="flex items-center gap-3 mb-3">
                <h2 className="text-[11px] font-semibold uppercase tracking-widest text-steel">
                  {CATEGORY_LABELS[cat]}
                </h2>
                <div className="flex-1 h-px bg-hairline" />
                <span className="text-[11px] text-muted">
                  {items.filter((i) => i.status === 'connected').length}/{items.length}
                </span>
              </div>
              <div className="space-y-2">
                {items.map((integration, idx) => (
                  <motion.div
                    key={integration.id}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.2, delay: idx * 0.05 }}
                  >
                    <IntegrationCard
                      integration={integration}
                      onConnect={setConnecting}
                      onDisconnect={handleDisconnect}
                    />
                  </motion.div>
                ))}
              </div>
            </motion.section>
          )
        })}
      </div>

      {connecting && (
        <ConnectModal
          integration={connecting}
          onClose={() => setConnecting(null)}
          onConnected={refresh}
        />
      )}
    </>
  )
}
