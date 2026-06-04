'use client'

import { useEffect, useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Topbar } from '@/components/layout/Topbar'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { getCampaign, getContent, getLedger, getCampaignBudgetStatus, updateCampaign, deleteCampaign } from '@/lib/store'
import type { Campaign, Content, TokenLedgerEntry, CampaignStatus } from '@/lib/types'
import Link from 'next/link'

function CampaignDetail() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const id = searchParams.get('id') ?? ''
  const [campaign, setCampaign] = useState<Campaign | null>(null)
  const [content, setContent] = useState<Content[]>([])
  const [ledger, setLedger] = useState<TokenLedgerEntry[]>([])

  useEffect(() => {
    if (!id) { router.push('/campaigns'); return }
    const c = getCampaign(id)
    if (!c) { router.push('/campaigns'); return }
    setCampaign(c)
    setContent(getContent(id))
    setLedger(getLedger(id))
  }, [id, router])

  if (!campaign) return null

  const budgetStatus = getCampaignBudgetStatus(campaign)
  const pct = Math.min((campaign.tokensUsed / campaign.tokenBudget) * 100, 100)
  const totalCost = ledger.reduce((s, e) => s + e.costUsd, 0)

  const STATUSES: CampaignStatus[] = ['draft', 'active', 'paused', 'complete']

  function changeStatus(s: CampaignStatus) {
    updateCampaign(campaign!.id, { status: s })
    setCampaign((c) => c ? { ...c, status: s } : c)
  }

  function handleDelete() {
    if (!confirm(`Delete campaign "${campaign!.name}"? This cannot be undone.`)) return
    deleteCampaign(campaign!.id)
    router.push('/campaigns')
  }

  return (
    <>
      <Topbar
        title={campaign.name}
        action={
          <div className="flex items-center gap-2">
            <select
              value={campaign.status}
              onChange={(e) => changeStatus(e.target.value as CampaignStatus)}
              className="rounded-[8px] border border-hairline bg-surface px-3 py-1.5 text-[12px] text-ink outline-none focus:border-primary"
            >
              {STATUSES.map((s) => <option key={s} value={s} className="capitalize">{s}</option>)}
            </select>
            <Button variant="destructive" size="sm" onClick={handleDelete}>Delete</Button>
          </div>
        }
      />
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {budgetStatus === 'warning' && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-[8px] px-4 py-3 text-[13px] text-warning font-medium">
            Budget warning: {Math.round(pct)}% of token budget used. Generation will be locked at 100%.
          </div>
        )}
        {budgetStatus === 'exceeded' && (
          <div className="bg-red-50 border border-red-200 rounded-[8px] px-4 py-3 text-[13px] text-error font-medium">
            Budget exceeded. AI generation is locked for this campaign. Contact an owner to increase the budget.
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Status', value: <Badge status={campaign.status} /> },
            { label: 'Content Items', value: content.length },
            { label: 'Tokens Used', value: campaign.tokensUsed.toLocaleString() },
            { label: 'AI Spend', value: `$${totalCost.toFixed(4)}` },
          ].map((s) => (
            <Card key={s.label} raised>
              <div className="text-[11px] font-medium uppercase tracking-wide text-steel mb-1">{s.label}</div>
              <div className="text-[20px] font-bold text-ink">{s.value}</div>
            </Card>
          ))}
        </div>

        <Card raised>
          <h2 className="text-[14px] font-semibold text-ink mb-3">Token Budget</h2>
          <div className="flex items-center justify-between mb-2">
            <span className="text-[13px] text-steel">{campaign.tokensUsed.toLocaleString()} / {campaign.tokenBudget.toLocaleString()} tokens</span>
            <Badge status={budgetStatus} label={`${Math.round(pct)}%`} />
          </div>
          <div className="w-full bg-hairline rounded-full h-2">
            <div
              className={['h-2 rounded-full transition-all', budgetStatus === 'exceeded' ? 'bg-error' : budgetStatus === 'warning' ? 'bg-warning' : 'bg-primary'].join(' ')}
              style={{ width: `${pct}%` }}
            />
          </div>
        </Card>

        <Card raised>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[14px] font-semibold text-ink">Content</h2>
            <Link href={`/studio?campaign=${campaign.id}`}>
              <Button size="sm">+ Generate Content</Button>
            </Link>
          </div>
          {content.length === 0 ? (
            <p className="text-[13px] text-muted py-4 text-center">No content yet. Generate some in the AI Studio.</p>
          ) : (
            <div className="space-y-2">
              {content.map((item) => (
                <div key={item.id} className="flex items-center justify-between p-3 rounded-[8px] bg-surface">
                  <div>
                    <div className="text-[13px] font-medium text-ink">{item.title}</div>
                    <div className="text-[11px] text-muted capitalize">{item.channel} · {item.type}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    {item.tokensUsed && <span className="text-[11px] text-muted">{item.tokensUsed.toLocaleString()} tokens</span>}
                    <Badge status={item.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {ledger.length > 0 && (
          <Card raised>
            <h2 className="text-[14px] font-semibold text-ink mb-4">Token Ledger</h2>
            <div className="space-y-2">
              {ledger.slice(-10).reverse().map((entry) => (
                <div key={entry.id} className="flex items-center justify-between text-[12px] py-1.5 border-b border-hairline last:border-0">
                  <div>
                    <span className="text-ink font-medium">{entry.model}</span>
                    <span className="text-muted ml-2">{new Date(entry.timestamp).toLocaleString()}</span>
                  </div>
                  <div className="flex items-center gap-4 text-right">
                    <span className="text-steel">{entry.totalTokens.toLocaleString()} tokens</span>
                    <span className="text-ink font-medium">${entry.costUsd.toFixed(6)}</span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    </>
  )
}

export default function CampaignDetailPage() {
  return (
    <Suspense>
      <CampaignDetail />
    </Suspense>
  )
}
