'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Bot, Send, X, Loader2, Zap, Check, AlertCircle, RotateCcw, ChevronDown, ChevronUp } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getSettings } from '@/lib/store'
import { ASSISTANT_TOOLS, executeTool, buildContextSnapshot, buildSystemPrompt } from '@/lib/assistant-tools'
import type { ChatMessage, AssistantToolCall, AssistantToolResult, UsageStats } from '@/lib/types'

// ─── Compact tool result chip ─────────────────────────────────────────────────

const TOOL_ICONS: Record<string, string> = {
  create_task: '✅', update_task: '✏️', bulk_create_tasks: '📋',
  create_campaign: '🚀', update_campaign: '📢',
  qualify_lead: '🎯', bulk_qualify_leads: '⚡', get_data: '📊',
  create_calendar_event: '📅', get_calendar_events: '📆',
}

function ToolChip({ result }: { result: AssistantToolResult }) {
  const icon = TOOL_ICONS[result.toolName] ?? '🔧'
  const d = result.data as Record<string, unknown> | undefined

  let summary = result.error ?? 'Done'
  if (result.success && d) {
    if (d.title)   summary = `"${String(d.title)}"`
    else if (d.name)    summary = `"${String(d.name)}"`
    else if (d.created) summary = `${String(d.created)} tasks`
    else if (d.count)   summary = `${String(d.count)} leads`
    else if (Array.isArray(d.events)) summary = `${(d.events as unknown[]).length} events`
    else if (result.toolName === 'get_data') summary = 'fetched'
    if (d.assignee && d.assignee !== 'Unassigned') summary += ` → ${String(d.assignee)}`
    if (d.priority) summary += ` · ${String(d.priority)}`
    if (d.start && result.toolName === 'create_calendar_event') {
      const dt = new Date(String(d.start))
      summary += ` · ${dt.toLocaleDateString([], { month: 'short', day: 'numeric' })} ${dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
    }
  }

  return (
    <span className={cn(
      'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium',
      result.success
        ? 'bg-green-500/10 border border-green-500/15 text-green-400'
        : 'bg-red-500/10 border border-red-500/15 text-red-400',
    )}>
      {icon} {summary}
    </span>
  )
}

// ─── Compact message row ──────────────────────────────────────────────────────

function CompactMessage({ msg }: { msg: ChatMessage }) {
  const isUser = msg.role === 'user'
  return (
    <div className={cn('flex gap-2 items-start', isUser && 'flex-row-reverse')}>
      <div className={cn(
        'w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5',
        isUser ? 'bg-white/10' : 'bg-primary/10 border border-primary/15',
      )}>
        {isUser
          ? <span className="text-[9px] text-steel">U</span>
          : <Bot className="w-2.5 h-2.5 text-primary" />}
      </div>
      <div className={cn('flex-1 min-w-0', isUser && 'text-right')}>
        {msg.isLoading ? (
          <span className="flex items-center gap-1.5 text-[12px] text-muted">
            <Loader2 className="w-3 h-3 animate-spin shrink-0" /> Thinking…
          </span>
        ) : (
          <>
            {msg.content && (
              <p className="text-[12px] leading-relaxed text-ink whitespace-pre-wrap">{msg.content}</p>
            )}
            {msg.toolResults && msg.toolResults.length > 0 && (
              <div className={cn('flex flex-wrap gap-1 mt-1', isUser && 'justify-end')}>
                {msg.toolResults.map((r, i) => <ToolChip key={i} result={r} />)}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

// ─── Helper ───────────────────────────────────────────────────────────────────

function uid() { return Math.random().toString(36).slice(2) + Date.now().toString(36) }

// ─── AssistantBar ─────────────────────────────────────────────────────────────

export function AssistantBar() {
  const [messages, setMessages]   = useState<ChatMessage[]>([])
  const [input, setInput]         = useState('')
  const [thinking, setThinking]   = useState(false)
  const [panelOpen, setPanelOpen] = useState(false)
  const [error, setError]         = useState<string | null>(null)
  const [usage, setUsage]         = useState<UsageStats | null>(null)

  const apiMessages  = useRef<unknown[]>([])
  const scrollRef    = useRef<HTMLDivElement>(null)
  const inputRef     = useRef<HTMLInputElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const systemPrompt = useRef(buildSystemPrompt(buildContextSnapshot()))

  // Auto-scroll to bottom when messages update
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [messages])

  // Close panel on outside click
  useEffect(() => {
    if (!panelOpen) return
    function onDown(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setPanelOpen(false)
      }
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [panelOpen])

  // ─── Agentic loop ────────────────────────────────────────────────────────────

  const runAgent = useCallback(async (userText: string) => {
    const settings = getSettings()
    if (!settings.openrouterApiKey) { setError('No API key — go to Settings'); return }

    setThinking(true)
    setError(null)
    setPanelOpen(true)

    const userMsg: ChatMessage = { id: uid(), role: 'user', content: userText }
    setMessages((prev) => [...prev, userMsg])
    apiMessages.current.push({ role: 'user', content: userText })

    const loadingId = uid()
    setMessages((prev) => [...prev, { id: loadingId, role: 'assistant', content: '', isLoading: true }])

    const accUsage: UsageStats = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 }
    const allToolResults: AssistantToolResult[] = []
    let finalText = ''

    try {
      for (let iter = 0; iter < 8; iter++) {
        const res = await fetch('/api/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages:     apiMessages.current,
            systemPrompt: systemPrompt.current,
            tools:        ASSISTANT_TOOLS,
            model:        settings.assistantModel || 'anthropic/claude-sonnet-4-5',
            apiKey:       settings.openrouterApiKey,
          }),
        })

        const data = await res.json() as {
          choices?: Array<{ message: { content: string | null; tool_calls?: AssistantToolCall[] } }>
          usage?: { prompt_tokens?: number; completion_tokens?: number; prompt_tokens_details?: { cached_tokens?: number }; cache_read_input_tokens?: number; cache_creation_input_tokens?: number }
          error?: { message?: string }
        }

        if (data.error) throw new Error(data.error.message ?? 'API error')

        if (data.usage) {
          accUsage.inputTokens      += data.usage.prompt_tokens ?? 0
          accUsage.outputTokens     += data.usage.completion_tokens ?? 0
          accUsage.cacheReadTokens  += data.usage.prompt_tokens_details?.cached_tokens ?? data.usage.cache_read_input_tokens ?? 0
          accUsage.cacheWriteTokens += data.usage.cache_creation_input_tokens ?? 0
        }

        const message   = data.choices?.[0]?.message
        const toolCalls = message?.tool_calls ?? []
        const text      = message?.content ?? ''

        apiMessages.current.push({ role: 'assistant', content: text, tool_calls: toolCalls.length ? toolCalls : undefined })

        if (!toolCalls.length) { finalText = text; break }

        const toolMsgs: unknown[] = []
        for (const call of toolCalls) {
          let args: Record<string, unknown> = {}
          try { args = JSON.parse(call.function.arguments) } catch { /* noop */ }
          const result = await executeTool(call.function.name, args)
          allToolResults.push({ ...result, toolCallId: call.id })
          toolMsgs.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result.success ? result.data : { error: result.error }) })
        }
        apiMessages.current.push(...toolMsgs)
      }
    } catch (e) {
      setError(String(e))
    }

    setMessages((prev) => prev.map((m) =>
      m.id === loadingId
        ? { ...m, content: finalText, isLoading: false, toolResults: allToolResults }
        : m,
    ))
    setUsage(accUsage)
    setThinking(false)
  }, [])

  function handleSubmit() {
    const text = input.trim()
    if (!text || thinking) return
    setInput('')
    runAgent(text)
  }

  function handleClear() {
    setMessages([])
    apiMessages.current = []
    setUsage(null)
    setError(null)
    setPanelOpen(false)
  }

  const hasMessages  = messages.length > 0
  const settings     = typeof window !== 'undefined' ? getSettings() : null
  const isAnthropic  = (settings?.assistantModel ?? '').startsWith('anthropic/')
  const cachedTokens = usage?.cacheReadTokens ?? 0

  return (
    <div ref={containerRef} className="relative z-40 px-4 pt-3">
      {/* ── Bar ── */}
      <div className={cn(
        'flex items-center gap-2 h-10 px-3 border border-hairline bg-surface-raised transition-all duration-200',
        panelOpen && hasMessages
          ? 'rounded-t-[12px] border-b-transparent'
          : 'rounded-[12px] shadow-lg shadow-black/20',
      )}>
        {/* Icon */}
        <div className="w-5 h-5 rounded-full bg-primary/10 border border-primary/15 flex items-center justify-center shrink-0">
          <Bot className="w-3 h-3 text-primary" />
        </div>

        {/* Input */}
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onFocus={() => { if (hasMessages) setPanelOpen(true) }}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmit() } if (e.key === 'Escape') setPanelOpen(false) }}
          placeholder={thinking ? 'Thinking…' : hasMessages ? 'Follow up…' : 'Ask AI — create tasks, manage campaigns, qualify leads…'}
          disabled={thinking}
          className="flex-1 min-w-0 bg-transparent outline-none text-[13px] text-ink placeholder:text-muted disabled:opacity-50"
        />

        {/* Status pills */}
        {usage && cachedTokens > 0 && (
          <span className="text-[10px] text-green-400 border border-green-500/20 bg-green-500/5 rounded-full px-1.5 py-0.5 flex items-center gap-0.5 shrink-0">
            <Zap className="w-2.5 h-2.5" />{cachedTokens.toLocaleString()}
          </span>
        )}
        {usage && (
          <span className="text-[10px] text-muted shrink-0 hidden sm:block">
            {(usage.inputTokens + usage.outputTokens).toLocaleString()} tok
          </span>
        )}

        {/* Clear */}
        {hasMessages && (
          <button
            onClick={handleClear}
            className="w-5 h-5 rounded-full flex items-center justify-center text-muted hover:text-ink hover:bg-white/8 transition-colors shrink-0"
            title="Clear conversation"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        )}

        {/* Toggle panel */}
        {hasMessages && (
          <button
            onClick={() => setPanelOpen((v) => !v)}
            className="w-5 h-5 rounded-full flex items-center justify-center text-muted hover:text-ink hover:bg-white/8 transition-colors shrink-0"
          >
            {panelOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        )}

        {/* Send */}
        <button
          onClick={handleSubmit}
          disabled={!input.trim() || thinking}
          className="w-6 h-6 rounded-[6px] flex items-center justify-center bg-primary text-canvas disabled:opacity-30 hover:bg-primary-hover transition-colors shrink-0"
        >
          {thinking
            ? <Loader2 className="w-3 h-3 animate-spin" />
            : <Send className="w-3 h-3" />}
        </button>
      </div>

      {/* ── Panel ── */}
      <AnimatePresence>
        {panelOpen && hasMessages && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <div className="border border-t-0 border-hairline rounded-b-[12px] bg-canvas shadow-xl shadow-black/30">
              {/* Error */}
              {error && (
                <div className="mx-3 mt-3 px-3 py-2 rounded-[8px] bg-error/10 border border-error/20 text-[11px] text-error flex items-center gap-2">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {error}
                  <button onClick={() => setError(null)} className="ml-auto text-muted hover:text-ink"><X className="w-3 h-3" /></button>
                </div>
              )}

              {/* Messages */}
              <div
                ref={scrollRef}
                className="max-h-[320px] overflow-y-auto px-3 py-3 space-y-3"
              >
                {messages.map((msg) => (
                  <CompactMessage key={msg.id} msg={msg} />
                ))}
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between px-3 pb-2.5 pt-1 border-t border-hairline">
                <span className="text-[10px] text-muted">
                  {isAnthropic ? '⚡ Prompt caching on' : (settings?.assistantModel?.split('/').pop() ?? 'AI')}
                </span>
                <a href="/assistant" className="text-[10px] text-muted hover:text-ink transition-colors">
                  Full screen →
                </a>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
