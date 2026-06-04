'use client'

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Topbar } from '@/components/layout/Topbar'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { getSettings, saveSettings } from '@/lib/store'
import type { AppSettings } from '@/lib/types'

const OPENROUTER_MODELS = [
  { id: 'openai/gpt-4o-mini', label: 'GPT-4o Mini (fast, cheap)' },
  { id: 'openai/gpt-4o', label: 'GPT-4o (best accuracy)' },
  { id: 'anthropic/claude-haiku-4-5', label: 'Claude Haiku (fast)' },
  { id: 'anthropic/claude-sonnet-4-5', label: 'Claude Sonnet (balanced)' },
  { id: 'google/gemini-flash-1.5', label: 'Gemini Flash (cheap)' },
  { id: 'meta-llama/llama-3.1-8b-instruct', label: 'Llama 3.1 8B (free tier)' },
]

const ASSISTANT_MODELS = [
  { id: 'anthropic/claude-sonnet-4-5', label: 'Claude Sonnet 4.5 — best tool use + caching ✦' },
  { id: 'anthropic/claude-haiku-4-5', label: 'Claude Haiku 4.5 — fast + caching' },
  { id: 'openai/gpt-4o', label: 'GPT-4o — strong tool use' },
  { id: 'openai/gpt-4o-mini', label: 'GPT-4o Mini — cheap' },
  { id: 'google/gemini-flash-1.5', label: 'Gemini Flash — fast' },
]

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="rounded-[14px] border border-hairline bg-surface p-6 space-y-5"
    >
      <h2 className="text-[13px] font-semibold text-ink">{title}</h2>
      {children}
    </motion.div>
  )
}

export default function SettingsPage() {
  const [form, setForm] = useState<AppSettings>({
    openrouterApiKey: '',
    openrouterModel:  'openai/gpt-4o-mini',
    assistantModel:   'anthropic/claude-sonnet-4-5',
    anthropicApiKey:  '',
    googleClientId:   '',
  })
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    setForm(getSettings())
  }, [])

  function handleSave() {
    saveSettings(form)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  function set(key: keyof AppSettings, value: string) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  return (
    <>
      <Topbar
        title="Settings"
        action={
          <Button onClick={handleSave}>
            {saved ? '✓ Saved' : 'Save Changes'}
          </Button>
        }
      />
      <div className="flex-1 overflow-y-auto p-6 space-y-5 max-w-2xl">

        {/* AI Settings */}
        <Section title="AI — OpenRouter">
          <p className="text-[12px] text-steel -mt-2">
            OpenRouter lets you use any AI model to classify incoming emails as hot leads or spam.
            Get your API key at{' '}
            <a
              href="https://openrouter.ai/keys"
              target="_blank"
              rel="noopener noreferrer"
              className="text-info underline underline-offset-2"
            >
              openrouter.ai/keys
            </a>
          </p>
          <Input
            label="API Key"
            type="password"
            placeholder="sk-or-v1-..."
            value={form.openrouterApiKey}
            onChange={(e) => set('openrouterApiKey', e.target.value)}
          />
          <div className="flex flex-col gap-1">
            <Label>Lead Classification Model</Label>
            <Select value={form.openrouterModel} onValueChange={(v) => set('openrouterModel', v)}>
              <SelectTrigger>
                <SelectValue placeholder="Select model…" />
              </SelectTrigger>
              <SelectContent>
                {OPENROUTER_MODELS.map((m) => (
                  <SelectItem key={m.id} value={m.id}>{m.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1">
            <Label>AI Assistant Model</Label>
            <p className="text-[11px] text-muted -mt-0.5">Anthropic models enable prompt caching — saves ~90% on system prompt tokens after the first message.</p>
            <Select value={form.assistantModel} onValueChange={(v) => set('assistantModel', v)}>
              <SelectTrigger>
                <SelectValue placeholder="Select model…" />
              </SelectTrigger>
              <SelectContent>
                {ASSISTANT_MODELS.map((m) => (
                  <SelectItem key={m.id} value={m.id}>{m.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </Section>

        {/* Anthropic API Key (for Studio content generation in desktop app) */}
        <Section title="AI — Anthropic (Studio)">
          <p className="text-[12px] text-steel -mt-2">
            Used by the Content Studio to generate marketing copy directly via Anthropic Claude.
            Get your API key at{' '}
            <a
              href="https://console.anthropic.com/keys"
              target="_blank"
              rel="noopener noreferrer"
              className="text-info underline underline-offset-2"
            >
              console.anthropic.com/keys
            </a>
          </p>
          <Input
            label="API Key"
            type="password"
            placeholder="sk-ant-..."
            value={form.anthropicApiKey}
            onChange={(e) => set('anthropicApiKey', e.target.value)}
          />
        </Section>

        {/* Google Gmail Settings */}
        <Section title="Google Gmail — OAuth">
          <div className="text-[12px] text-steel -mt-2 space-y-2">
            <p>
              To read emails from Gmail, you need a Google OAuth 2.0 Client ID.
              Follow these steps:
            </p>
            <ol className="list-decimal list-inside space-y-1 text-[11px] text-muted">
              <li>Go to <span className="text-steel font-mono">console.cloud.google.com</span> → APIs & Services → Credentials</li>
              <li>Create a project and enable the <span className="font-medium text-steel">Gmail API</span></li>
              <li>Create OAuth 2.0 Client ID (type: Web application)</li>
              <li>Add <span className="font-mono text-steel">http://localhost:3000</span> to Authorized JavaScript origins</li>
              <li>Copy the Client ID below</li>
            </ol>
          </div>
          <Input
            label="Google OAuth Client ID"
            placeholder="xxxxxxxxxxxx.apps.googleusercontent.com"
            value={form.googleClientId}
            onChange={(e) => set('googleClientId', e.target.value)}
          />
          {form.googleClientId && (
            <div className="flex items-center gap-2 text-[12px] text-success">
              <span className="w-1.5 h-1.5 rounded-full bg-success inline-block" />
              Client ID configured — go to Leads to connect Gmail
            </div>
          )}
        </Section>

        {/* Danger zone: clear auth */}
        {(form.googleAccessToken) && (
          <Section title="Connected Account">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[13px] text-ink">{form.googleUserName ?? 'Google Account'}</div>
                <div className="text-[11px] text-steel">{form.googleUserEmail}</div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setForm((f) => ({ ...f, googleAccessToken: undefined, googleTokenExpiry: undefined, googleUserEmail: undefined, googleUserName: undefined }))
                  saveSettings({ googleAccessToken: undefined, googleTokenExpiry: undefined, googleUserEmail: undefined, googleUserName: undefined })
                }}
                className="text-error hover:text-error"
              >
                Disconnect
              </Button>
            </div>
          </Section>
        )}

      </div>
    </>
  )
}
