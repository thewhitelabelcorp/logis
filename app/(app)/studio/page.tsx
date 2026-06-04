'use client'

import { useEffect, useState, useRef, useCallback } from 'react'
import { useSearchParams } from 'next/navigation'
import { Topbar } from '@/components/layout/Topbar'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input, Textarea } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import {
  getCampaigns,
  getBrands,
  saveContent,
  appendLedgerEntry,
  getCampaign,
  getCampaignBudgetStatus,
  getUser,
  getMember,
  getMemberBudgetStatus,
  getMemberTokenUsage,
} from '@/lib/store'
import type { Campaign, Brand, ContentType, Channel, GenerateResponse } from '@/lib/types'

const MODELS = [
  { id: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6', note: 'Best quality' },
  { id: 'claude-haiku-4-5-20251001', label: 'Claude Haiku 4.5', note: 'Fastest · cheapest' },
] as const

const CONTENT_TYPES: ContentType[] = ['post', 'email', 'ad_copy', 'landing_page', 'brief', 'report']
const CHANNELS: Channel[] = ['linkedin', 'x', 'instagram', 'email', 'web']

export default function StudioPage() {
  const searchParams = useSearchParams()
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [brands, setBrands] = useState<Brand[]>([])
  const [selectedCampaignId, setSelectedCampaignId] = useState('')
  const [model, setModel] = useState<typeof MODELS[number]['id']>('claude-sonnet-4-6')
  const [prompt, setPrompt] = useState('')
  const [title, setTitle] = useState('')
  const [contentType, setContentType] = useState<ContentType>('post')
  const [channel, setChannel] = useState<Channel>('linkedin')
  const [output, setOutput] = useState('')
  const [generating, setGenerating] = useState(false)
  const [lastTokens, setLastTokens] = useState<{ input: number; output: number } | null>(null)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const outputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const c = getCampaigns()
    const b = getBrands()
    setCampaigns(c)
    setBrands(b)
    const paramCampaign = searchParams.get('campaign')
    if (paramCampaign) {
      setSelectedCampaignId(paramCampaign)
    } else if (c.length > 0) {
      setSelectedCampaignId(c[0].id)
    }
  }, [searchParams])

  const selectedCampaign = campaigns.find((c) => c.id === selectedCampaignId)
  const budgetStatus = selectedCampaign ? getCampaignBudgetStatus(selectedCampaign) : 'ok'
  const user = getUser()
  const currentMember = getMember(user.id)
  const memberBudgetStatus = currentMember ? getMemberBudgetStatus(currentMember) : 'unlimited'
  const blocked = budgetStatus === 'exceeded' || memberBudgetStatus === 'exceeded'
  const blockReason = memberBudgetStatus === 'exceeded'
    ? 'Personal token budget exceeded'
    : budgetStatus === 'exceeded'
      ? 'Campaign budget exceeded'
      : null

  const buildContext = useCallback(() => {
    const brand = brands.find((b) => b.id === selectedCampaign?.brandId)
    const parts: string[] = []
    if (brand) {
      parts.push(`Brand: ${brand.name}`)
      if (brand.voiceNotes) parts.push(`Voice & Tone: ${brand.voiceNotes}`)
    }
    if (selectedCampaign?.goal) parts.push(`Campaign Goal: ${selectedCampaign.goal}`)
    parts.push(`Content Type: ${contentType}`)
    parts.push(`Channel: ${channel}`)
    return parts.join('\n')
  }, [brands, selectedCampaign, contentType, channel])

  async function generate() {
    if (!prompt.trim() || blocked) return
    setGenerating(true)
    setError('')
    setOutput('')
    setSaved(false)

    try {
      const res = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          model,
          campaignId: selectedCampaignId || undefined,
          brandContext: buildContext(),
        }),
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Generation failed' }))
        throw new Error(err.error || 'Generation failed')
      }

      const data: GenerateResponse = await res.json()
      setOutput(data.content)
      setLastTokens({ input: data.inputTokens, output: data.outputTokens })

      appendLedgerEntry({
        timestamp: new Date().toISOString(),
        userId: user.id,
        userName: user.name,
        model: data.model,
        inputTokens: data.inputTokens,
        outputTokens: data.outputTokens,
        totalTokens: data.inputTokens + data.outputTokens,
        campaignId: selectedCampaignId || undefined,
      })

      if (selectedCampaignId) {
        const updated = getCampaign(selectedCampaignId)
        if (updated) setCampaigns((cs) => cs.map((c) => (c.id === selectedCampaignId ? updated : c)))
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unknown error')
    } finally {
      setGenerating(false)
    }
  }

  function saveAsContent() {
    if (!output || !title.trim()) return
    const user = getUser()
    saveContent({
      campaignId: selectedCampaignId,
      title: title || prompt.slice(0, 60),
      body: output,
      type: contentType,
      channel,
      status: 'review',
      aiGenerated: true,
      model,
      tokensUsed: lastTokens ? lastTokens.input + lastTokens.output : undefined,
      createdBy: user.id,
    })
    setSaved(true)
  }

  return (
    <>
      <Topbar title="AI Studio" />
      <div className="flex-1 overflow-y-auto p-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-6xl">
          <div className="space-y-4">
            <Card raised>
              <h2 className="text-[13px] font-semibold text-ink mb-4">Context</h2>
              <div className="space-y-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-medium uppercase tracking-wide text-steel">Campaign</label>
                  <select
                    value={selectedCampaignId}
                    onChange={(e) => setSelectedCampaignId(e.target.value)}
                    className="w-full rounded-[8px] border border-hairline bg-canvas px-3 py-2 text-[13px] text-ink outline-none focus:border-primary"
                  >
                    <option value="">No campaign</option>
                    {campaigns.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                {selectedCampaign && (
                  <div className="p-3 rounded-[8px] bg-surface text-[12px] space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-steel">Campaign budget</span>
                      <Badge status={budgetStatus} label={`${Math.round((selectedCampaign.tokensUsed / selectedCampaign.tokenBudget) * 100)}%`} />
                    </div>
                    <div className="w-full bg-hairline rounded-full h-1.5 mt-1">
                      <div
                        className={['h-1.5 rounded-full', budgetStatus === 'exceeded' ? 'bg-error' : budgetStatus === 'warning' ? 'bg-warning' : 'bg-primary'].join(' ')}
                        style={{ width: `${Math.min((selectedCampaign.tokensUsed / selectedCampaign.tokenBudget) * 100, 100)}%` }}
                      />
                    </div>
                  </div>
                )}

                {currentMember && currentMember.tokenBudget > 0 && (
                  <div className="p-3 rounded-[8px] bg-surface text-[12px] space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-steel">Your personal budget</span>
                      <Badge
                        status={memberBudgetStatus === 'unlimited' ? 'ok' : memberBudgetStatus}
                        label={`${Math.round((getMemberTokenUsage(user.id) / currentMember.tokenBudget) * 100)}%`}
                      />
                    </div>
                    <div className="w-full bg-hairline rounded-full h-1.5 mt-1">
                      <div
                        className={['h-1.5 rounded-full', memberBudgetStatus === 'exceeded' ? 'bg-error' : memberBudgetStatus === 'warning' ? 'bg-warning' : 'bg-info'].join(' ')}
                        style={{ width: `${Math.min((getMemberTokenUsage(user.id) / currentMember.tokenBudget) * 100, 100)}%` }}
                      />
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted">{getMemberTokenUsage(user.id).toLocaleString()} used</span>
                      <span className="text-muted">{currentMember.tokenBudget.toLocaleString()} limit</span>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-medium uppercase tracking-wide text-steel">Type</label>
                    <select
                      value={contentType}
                      onChange={(e) => setContentType(e.target.value as ContentType)}
                      className="w-full rounded-[8px] border border-hairline bg-canvas px-3 py-2 text-[13px] text-ink outline-none focus:border-primary capitalize"
                    >
                      {CONTENT_TYPES.map((t) => <option key={t} value={t} className="capitalize">{t.replace('_', ' ')}</option>)}
                    </select>
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-medium uppercase tracking-wide text-steel">Channel</label>
                    <select
                      value={channel}
                      onChange={(e) => setChannel(e.target.value as Channel)}
                      className="w-full rounded-[8px] border border-hairline bg-canvas px-3 py-2 text-[13px] text-ink outline-none focus:border-primary"
                    >
                      {CHANNELS.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-medium uppercase tracking-wide text-steel">Model</label>
                  <div className="flex gap-2">
                    {MODELS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setModel(m.id)}
                        className={[
                          'flex-1 px-3 py-2 rounded-[8px] text-left border transition-colors',
                          model === m.id
                            ? 'border-primary bg-primary/5 text-primary'
                            : 'border-hairline bg-surface text-steel hover:border-primary/40',
                        ].join(' ')}
                      >
                        <div className="text-[12px] font-medium">{m.label}</div>
                        <div className="text-[10px] opacity-70">{m.note}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </Card>

            <Card raised>
              <h2 className="text-[13px] font-semibold text-ink mb-3">Prompt</h2>
              <div className="p-2.5 rounded-[8px] bg-surface border border-hairline mb-3">
                <div className="text-[10px] font-medium uppercase tracking-wide text-muted mb-1">Context injected automatically</div>
                <div className="text-[11px] text-steel whitespace-pre-line">{buildContext()}</div>
              </div>
              <Textarea
                placeholder="Write a LinkedIn post announcing our new product feature..."
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                className="min-h-[120px]"
              />
              {error && <p className="text-[12px] text-error mt-2">{error}</p>}
              <Button
                className="w-full mt-3"
                onClick={generate}
                loading={generating}
                disabled={!prompt.trim() || blocked}
              >
                {blocked ? `${blockReason} — Locked` : generating ? 'Generating...' : 'Generate'}
              </Button>
            </Card>
          </div>

          <div className="space-y-4">
            <Card raised className="flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-[13px] font-semibold text-ink">Output</h2>
                {lastTokens && (
                  <div className="flex items-center gap-3 text-[11px] text-muted">
                    <span>{lastTokens.input.toLocaleString()} in</span>
                    <span>{lastTokens.output.toLocaleString()} out</span>
                    <span className="text-ink font-medium">{(lastTokens.input + lastTokens.output).toLocaleString()} total</span>
                  </div>
                )}
              </div>
              <textarea
                ref={outputRef}
                value={output}
                onChange={(e) => setOutput(e.target.value)}
                placeholder="Generated content will appear here..."
                className="w-full flex-1 min-h-[300px] rounded-[8px] border border-hairline bg-surface p-3 text-[13px] text-ink resize-none outline-none focus:border-primary font-mono"
              />
            </Card>

            {output && (
              <Card raised>
                <h2 className="text-[13px] font-semibold text-ink mb-3">Save as Content</h2>
                <div className="space-y-3">
                  <Input
                    label="Content Title"
                    placeholder="Q3 LinkedIn announcement"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                  <div className="flex gap-2">
                    <Button
                      className="flex-1"
                      onClick={saveAsContent}
                      disabled={!title.trim() || saved}
                    >
                      {saved ? 'Saved — pending review' : 'Save for Review'}
                    </Button>
                    <Button variant="secondary" onClick={() => { setOutput(''); setLastTokens(null); setSaved(false) }}>
                      Clear
                    </Button>
                  </div>
                  {saved && (
                    <p className="text-[12px] text-success text-center">Content saved and sent for review.</p>
                  )}
                </div>
              </Card>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
