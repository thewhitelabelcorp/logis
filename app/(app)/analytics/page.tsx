'use client'

import { useEffect, useState } from 'react'
import { Topbar } from '@/components/layout/Topbar'
import { Card } from '@/components/ui/Card'
import { getLedger, getCampaigns } from '@/lib/store'
import type { TokenLedgerEntry, Campaign } from '@/lib/types'

export default function AnalyticsPage() {
  const [ledger, setLedger] = useState<TokenLedgerEntry[]>([])
  const [campaigns, setCampaigns] = useState<Campaign[]>([])

  useEffect(() => {
    setLedger(getLedger())
    setCampaigns(getCampaigns())
  }, [])

  const totalTokens = ledger.reduce((s, e) => s + e.totalTokens, 0)
  const totalCost = ledger.reduce((s, e) => s + e.costUsd, 0)
  const totalCalls = ledger.length

  const byCampaign = campaigns.map((c) => {
    const entries = ledger.filter((e) => e.campaignId === c.id)
    return {
      campaign: c,
      tokens: entries.reduce((s, e) => s + e.totalTokens, 0),
      cost: entries.reduce((s, e) => s + e.costUsd, 0),
      calls: entries.length,
    }
  }).filter((r) => r.tokens > 0).sort((a, b) => b.tokens - a.tokens)

  const byModel = Object.entries(
    ledger.reduce<Record<string, { tokens: number; cost: number; calls: number }>>((acc, e) => {
      if (!acc[e.model]) acc[e.model] = { tokens: 0, cost: 0, calls: 0 }
      acc[e.model].tokens += e.totalTokens
      acc[e.model].cost += e.costUsd
      acc[e.model].calls += 1
      return acc
    }, {}),
  ).sort((a, b) => b[1].tokens - a[1].tokens)

  const byUser = Object.entries(
    ledger.reduce<Record<string, { tokens: number; cost: number; calls: number }>>((acc, e) => {
      const key = e.userName
      if (!acc[key]) acc[key] = { tokens: 0, cost: 0, calls: 0 }
      acc[key].tokens += e.totalTokens
      acc[key].cost += e.costUsd
      acc[key].calls += 1
      return acc
    }, {}),
  ).sort((a, b) => b[1].tokens - a[1].tokens)

  return (
    <>
      <Topbar title="Analytics" />
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: 'Total AI Calls', value: totalCalls.toLocaleString() },
            { label: 'Total Tokens', value: totalTokens.toLocaleString() },
            { label: 'Total Spend', value: `$${totalCost.toFixed(4)}` },
          ].map((s) => (
            <Card key={s.label} raised>
              <div className="text-[11px] font-medium uppercase tracking-wide text-steel mb-1">{s.label}</div>
              <div className="text-[28px] font-bold text-ink">{s.value}</div>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card raised>
            <h2 className="text-[14px] font-semibold text-ink mb-4">By Campaign</h2>
            {byCampaign.length === 0 ? (
              <p className="text-[13px] text-muted text-center py-4">No campaign data yet</p>
            ) : (
              <div className="space-y-3">
                {byCampaign.map(({ campaign, tokens, cost, calls }) => {
                  const pct = totalTokens > 0 ? (tokens / totalTokens) * 100 : 0
                  return (
                    <div key={campaign.id}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[13px] font-medium text-ink">{campaign.name}</span>
                        <div className="flex items-center gap-3 text-[11px] text-muted">
                          <span>{calls} calls</span>
                          <span>{tokens.toLocaleString()} tokens</span>
                          <span className="text-ink font-medium">${cost.toFixed(4)}</span>
                        </div>
                      </div>
                      <div className="w-full bg-hairline rounded-full h-1.5">
                        <div className="h-1.5 rounded-full bg-primary" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </Card>

          <Card raised>
            <h2 className="text-[14px] font-semibold text-ink mb-4">By Model</h2>
            {byModel.length === 0 ? (
              <p className="text-[13px] text-muted text-center py-4">No model data yet</p>
            ) : (
              <div className="space-y-3">
                {byModel.map(([model, stats]) => {
                  const pct = totalTokens > 0 ? (stats.tokens / totalTokens) * 100 : 0
                  return (
                    <div key={model}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[12px] font-medium text-ink truncate max-w-[180px]">{model}</span>
                        <div className="flex items-center gap-3 text-[11px] text-muted">
                          <span>{stats.tokens.toLocaleString()} tokens</span>
                          <span className="text-ink font-medium">${stats.cost.toFixed(4)}</span>
                        </div>
                      </div>
                      <div className="w-full bg-hairline rounded-full h-1.5">
                        <div className="h-1.5 rounded-full bg-info" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </Card>
        </div>

        <Card raised>
          <h2 className="text-[14px] font-semibold text-ink mb-4">Token Ledger (last 50)</h2>
          {ledger.length === 0 ? (
            <p className="text-[13px] text-muted text-center py-4">No ledger entries yet. Generate some content in the AI Studio.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[12px]">
                <thead>
                  <tr className="border-b border-hairline text-left">
                    <th className="pb-2 font-medium text-steel">Time</th>
                    <th className="pb-2 font-medium text-steel">User</th>
                    <th className="pb-2 font-medium text-steel">Model</th>
                    <th className="pb-2 font-medium text-steel text-right">Input</th>
                    <th className="pb-2 font-medium text-steel text-right">Output</th>
                    <th className="pb-2 font-medium text-steel text-right">Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.slice(-50).reverse().map((entry) => (
                    <tr key={entry.id} className="border-b border-hairline last:border-0">
                      <td className="py-2 text-muted">{new Date(entry.timestamp).toLocaleString()}</td>
                      <td className="py-2 text-ink">{entry.userName}</td>
                      <td className="py-2 text-steel">{entry.model.replace('claude-', '').replace('-', ' ')}</td>
                      <td className="py-2 text-right text-steel">{entry.inputTokens.toLocaleString()}</td>
                      <td className="py-2 text-right text-steel">{entry.outputTokens.toLocaleString()}</td>
                      <td className="py-2 text-right font-medium text-ink">${entry.costUsd.toFixed(6)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </>
  )
}
