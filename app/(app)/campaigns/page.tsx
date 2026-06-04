'use client'

import { useEffect, useState, useCallback } from 'react'
import { Topbar } from '@/components/layout/Topbar'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input, Textarea } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import Link from 'next/link'
import { getCampaigns, saveCampaign, getBrands, getCampaignBudgetStatus } from '@/lib/store'
import type { Campaign, Brand, CampaignStatus, Channel } from '@/lib/types'

const CHANNELS: Channel[] = ['linkedin', 'x', 'instagram', 'email', 'web']

function NewCampaignModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const [brands, setBrands] = useState<Brand[]>([])
  const [form, setForm] = useState({
    name: '',
    brandId: '',
    goal: '',
    startDate: '',
    endDate: '',
    tokenBudget: '100000',
    channels: [] as Channel[],
    status: 'active' as CampaignStatus,
  })

  useEffect(() => {
    const b = getBrands()
    setBrands(b)
    if (b.length > 0) setForm((f) => ({ ...f, brandId: b[0].id }))
  }, [open])

  function toggleChannel(ch: Channel) {
    setForm((f) => ({
      ...f,
      channels: f.channels.includes(ch) ? f.channels.filter((c) => c !== ch) : [...f.channels, ch],
    }))
  }

  function submit() {
    if (!form.name || !form.brandId) return
    saveCampaign({
      name: form.name,
      brandId: form.brandId,
      goal: form.goal,
      channels: form.channels,
      status: form.status,
      startDate: form.startDate || new Date().toISOString().split('T')[0],
      endDate: form.endDate || '',
      tokenBudget: Number(form.tokenBudget) || 100000,
    })
    onCreated()
    onClose()
    setForm({ name: '', brandId: brands[0]?.id ?? '', goal: '', startDate: '', endDate: '', tokenBudget: '100000', channels: [], status: 'active' })
  }

  return (
    <Modal open={open} onClose={onClose} title="New Campaign">
      <div className="space-y-4">
        <Input
          label="Campaign Name"
          placeholder="Q3 Product Launch"
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
        />
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium uppercase tracking-wide text-steel">Brand</label>
          <select
            className="w-full rounded-[8px] border border-hairline bg-canvas px-3 py-2 text-[13px] text-ink outline-none focus:border-primary"
            value={form.brandId}
            onChange={(e) => setForm((f) => ({ ...f, brandId: e.target.value }))}
          >
            {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </div>
        <Textarea
          label="Campaign Goal"
          placeholder="Drive 500 signups for the new product..."
          value={form.goal}
          onChange={(e) => setForm((f) => ({ ...f, goal: e.target.value }))}
          className="min-h-[60px]"
        />
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Start Date"
            type="date"
            value={form.startDate}
            onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
          />
          <Input
            label="End Date"
            type="date"
            value={form.endDate}
            onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
          />
        </div>
        <Input
          label="Token Budget"
          type="number"
          value={form.tokenBudget}
          onChange={(e) => setForm((f) => ({ ...f, tokenBudget: e.target.value }))}
        />
        <div className="flex flex-col gap-2">
          <label className="text-[11px] font-medium uppercase tracking-wide text-steel">Channels</label>
          <div className="flex flex-wrap gap-2">
            {CHANNELS.map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => toggleChannel(ch)}
                className={[
                  'px-3 py-1 rounded-full text-[12px] font-medium border transition-colors',
                  form.channels.includes(ch)
                    ? 'bg-primary text-white border-primary'
                    : 'bg-surface text-steel border-hairline hover:border-primary/40',
                ].join(' ')}
              >
                {ch}
              </button>
            ))}
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={!form.name}>Create Campaign</Button>
        </div>
      </div>
    </Modal>
  )
}

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [showNew, setShowNew] = useState(false)
  const [filter, setFilter] = useState<CampaignStatus | 'all'>('all')

  const refresh = useCallback(() => setCampaigns(getCampaigns()), [])

  useEffect(() => { refresh() }, [refresh])

  const filtered = filter === 'all' ? campaigns : campaigns.filter((c) => c.status === filter)

  return (
    <>
      <Topbar
        title="Campaigns"
        action={<Button onClick={() => setShowNew(true)}>+ New Campaign</Button>}
      />
      <div className="flex-1 overflow-y-auto p-6">
        <div className="flex gap-2 mb-5">
          {(['all', 'active', 'draft', 'paused', 'complete'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={[
                'px-3 py-1.5 rounded-[8px] text-[12px] font-medium transition-colors capitalize',
                filter === s ? 'bg-primary text-white' : 'bg-surface text-steel hover:bg-canvas',
              ].join(' ')}
            >
              {s}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="text-muted text-[13px]">No campaigns yet</div>
            <Button className="mt-4" onClick={() => setShowNew(true)}>Create your first campaign</Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map((c) => {
              const budgetStatus = getCampaignBudgetStatus(c)
              const pct = Math.min((c.tokensUsed / c.tokenBudget) * 100, 100)
              return (
                <Link key={c.id} href={`/campaigns/detail?id=${c.id}`}>
                  <Card raised className="hover:border-primary/30 transition-colors cursor-pointer h-full">
                    <div className="flex items-start justify-between mb-3">
                      <h3 className="text-[14px] font-semibold text-ink">{c.name}</h3>
                      <Badge status={c.status} />
                    </div>
                    {c.goal && <p className="text-[12px] text-steel mb-4 line-clamp-2">{c.goal}</p>}
                    <div className="mt-auto">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[11px] text-steel">Token budget</span>
                        <Badge status={budgetStatus} label={`${Math.round(pct)}%`} />
                      </div>
                      <div className="w-full bg-hairline rounded-full h-1.5">
                        <div
                          className={[
                            'h-1.5 rounded-full',
                            budgetStatus === 'exceeded' ? 'bg-error' : budgetStatus === 'warning' ? 'bg-warning' : 'bg-primary',
                          ].join(' ')}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex justify-between mt-1">
                        <span className="text-[11px] text-muted">{c.tokensUsed.toLocaleString()} used</span>
                        <span className="text-[11px] text-muted">{c.tokenBudget.toLocaleString()} limit</span>
                      </div>
                    </div>
                    {c.channels.length > 0 && (
                      <div className="flex gap-1 mt-3 flex-wrap">
                        {c.channels.map((ch) => (
                          <span key={ch} className="text-[10px] px-2 py-0.5 rounded-full bg-canvas border border-hairline text-steel capitalize">{ch}</span>
                        ))}
                      </div>
                    )}
                  </Card>
                </Link>
              )
            })}
          </div>
        )}
      </div>

      <NewCampaignModal open={showNew} onClose={() => setShowNew(false)} onCreated={refresh} />
    </>
  )
}
