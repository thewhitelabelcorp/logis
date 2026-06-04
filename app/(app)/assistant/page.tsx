'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Send, Bot, User, Sparkles, Zap, RotateCcw, ChevronDown, Check, X, AlertCircle, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/utils'
import { getSettings } from '@/lib/store'
import { ASSISTANT_TOOLS, executeTool, buildContextSnapshot } from '@/lib/assistant-tools'
import type { ChatMessage, AssistantToolCall, AssistantToolResult, UsageStats } from '@/lib/types'

// ─── System prompt ────────────────────────────────────────────────────────────

function buildSystemPrompt(contextSnapshot: string): string {
  return `You are an AI assistant embedded in a marketing operations platform. You help users manage their work by creating tasks, campaigns, and qualifying leads.

BEHAVIOR:
- Be concise. Confirm actions in 1-2 sentences max.
- Always use tools to actually perform actions — don't say you'll do something, just do it.
- When you need current data to make decisions, call get_data first.
- For bulk operations (e.g. "assign all urgent tasks"), call get_data first to get IDs, then act.
- When creating tasks from a project description, create all sub-tasks in one bulk_create_tasks call.
- Today's date: ${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}.

CURRENT PLATFORM DATA (snapshot taken at conversation start):
${contextSnapshot}`
}

// ─── Suggested prompts ────────────────────────────────────────────────────────

const SUGGESTIONS = [
  { icon: '📋', text: 'Create a Q3 email campaign with tasks for the team' },
  { icon: '🎯', text: 'Assign all urgent tasks to team members' },
  { icon: '🔥', text: 'Review my leads and mark the promising ones as hot' },
  { icon: '📦', text: 'Break down a product launch into tasks' },
  { icon: '📊', text: "Give me a summary of what's happening this week" },
  { icon: '🗑', text: 'Mark all newsletter and promotional emails as spam' },
]

// ─── Tool result cards ────────────────────────────────────────────────────────

const TOOL_LABELS: Record<string, string> = {
  create_task:        'Task Created',
  update_task:        'Task Updated',
  bulk_create_tasks:  'Tasks Created',
  create_campaign:    'Campaign Created',
  update_campaign:    'Campaign Updated',
  qualify_lead:       'Lead Qualified',
  bulk_qualify_leads: 'Leads Qualified',
  get_data:           'Data Fetched',
}

const TOOL_ICONS: Record<string, string> = {
  create_task:        '✅',
  update_task:        '✏️',
  bulk_create_tasks:  '📋',
  create_campaign:    '🚀',
  update_campaign:    '📢',
  qualify_lead:       '🎯',
  bulk_qualify_leads: '⚡',
  get_data:           '📊',
}

function ToolResultCard({ result }: { result: AssistantToolResult }) {
  const label = TOOL_LABELS[result.toolName] ?? result.toolName
  const icon  = TOOL_ICONS[result.toolName] ?? '🔧'
  const d = result.data as Record<string, unknown> | undefined

  return (
    <div className={cn(
      'rounded-[10px] border px-3 py-2.5 text-[12px] mt-2',
      result.success
        ? 'border-green-500/20 bg-green-500/5'
        : 'border-red-500/20 bg-red-500/5',
    )}>
      <div className="flex items-center gap-2 mb-1">
        <span>{icon}</span>
        <span className="font-semibold text-ink">{label}</span>
        {result.success
          ? <Check className="w-3 h-3 text-green-400 ml-auto" />
          : <AlertCircle className="w-3 h-3 text-red-400 ml-auto" />}
      </div>

      {result.error && <p className="text-red-400 text-[11px]">{result.error}</p>}

      {result.success && d && (
        <div className="text-steel space-y-0.5">
          {d.title    != null && <p><span className="text-muted">Title:</span> {String(d.title)}</p>}
          {d.name     != null && <p><span className="text-muted">Name:</span> {String(d.name)}</p>}
          {d.priority != null && <p><span className="text-muted">Priority:</span> <span className="capitalize">{String(d.priority)}</span></p>}
          {d.status   != null && <p><span className="text-muted">Status:</span> <span className="capitalize">{String(d.status)}</span></p>}
          {d.assignee != null && <p><span className="text-muted">Assignee:</span> {String(d.assignee)}</p>}
          {d.dueDate  != null && <p><span className="text-muted">Due:</span> {String(d.dueDate)}</p>}
          {Array.isArray(d.channels) && d.channels.length > 0 && <p><span className="text-muted">Channels:</span> {(d.channels as string[]).join(', ')}</p>}
          {d.created  != null && <p><span className="text-muted">Created:</span> {String(d.created)} tasks</p>}
          {d.count    != null && <p><span className="text-muted">Updated:</span> {String(d.count)} leads</p>}
          {result.toolName === 'get_data' && <p className="text-muted italic">Data retrieved — using to inform next action</p>}
        </div>
      )}
    </div>
  )
}

// ─── Chat message bubble ──────────────────────────────────────────────────────

function MessageBubble({ msg }: { msg: ChatMessage }) {
  const isUser = msg.role === 'user'

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={cn('flex gap-3', isUser ? 'flex-row-reverse' : 'flex-row')}
    >
      {/* Avatar */}
      <div className={cn(
        'w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-[12px]',
        isUser ? 'bg-white/15 text-ink' : 'bg-primary/15 border border-primary/20',
      )}>
        {isUser ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5 text-primary" />}
      </div>

      {/* Content */}
      <div className={cn('max-w-[80%]', isUser ? 'items-end' : 'items-start')}>
        <div className={cn(
          'rounded-[14px] px-4 py-3 text-[13px] leading-relaxed',
          isUser
            ? 'bg-white/10 text-ink rounded-tr-[4px]'
            : 'bg-surface-raised border border-hairline text-ink rounded-tl-[4px]',
        )}>
          {msg.isLoading ? (
            <div className="flex items-center gap-2 text-steel">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Thinking…</span>
            </div>
          ) : (
            <p className="whitespace-pre-wrap">{msg.content}</p>
          )}

          {/* Tool results */}
          {msg.toolResults && msg.toolResults.length > 0 && (
            <div className="mt-1 space-y-1">
              {msg.toolResults.map((r, i) => (
                <ToolResultCard key={i} result={r} />
              ))}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  )
}

// ─── Token usage badge ────────────────────────────────────────────────────────

function UsageBadge({ usage }: { usage: UsageStats }) {
  const saved = usage.cacheReadTokens
  return (
    <div className="flex items-center gap-3 text-[11px] text-muted">
      <span><span className="text-steel">{(usage.inputTokens + usage.outputTokens).toLocaleString()}</span> tokens</span>
      {saved > 0 && (
        <span className="text-green-400 flex items-center gap-1">
          <Zap className="w-2.5 h-2.5" />
          {saved.toLocaleString()} cached
        </span>
      )}
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

function uid() { return Math.random().toString(36).slice(2) + Date.now().toString(36) }

export default function AssistantPage() {
  const [messages, setMessages]       = useState<ChatMessage[]>([])
  const [input, setInput]             = useState('')
  const [thinking, setThinking]       = useState(false)
  const [error, setError]             = useState<string | null>(null)
  const [usage, setUsage]             = useState<UsageStats | null>(null)
  const [contextSnapshot]             = useState(() => buildContextSnapshot())
  const [systemPrompt]                = useState(() => buildSystemPrompt(buildContextSnapshot()))

  // OpenRouter API conversation history (separate from UI messages)
  const apiMessages = useRef<unknown[]>([])
  const scrollRef   = useRef<HTMLDivElement>(null)
  const inputRef    = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages])

  // ─── Agentic loop ─────────────────────────────────────────────────────────────

  const runAgent = useCallback(async (userText: string) => {
    const settings = getSettings()
    if (!settings.openrouterApiKey) {
      setError('OpenRouter API key not configured. Go to Settings.')
      return
    }

    setThinking(true)
    setError(null)

    // Add user message to UI
    const userMsg: ChatMessage = { id: uid(), role: 'user', content: userText }
    setMessages((prev) => [...prev, userMsg])

    // Add to API history
    apiMessages.current.push({ role: 'user', content: userText })

    // Add loading bubble
    const loadingId = uid()
    setMessages((prev) => [...prev, { id: loadingId, role: 'assistant', content: '', isLoading: true }])

    const accUsage: UsageStats = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 }
    const allToolResults: AssistantToolResult[] = []
    let finalText = ''

    try {
      const MAX_ITERS = 8

      for (let iter = 0; iter < MAX_ITERS; iter++) {
        const res = await fetch('/api/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages:     apiMessages.current,
            systemPrompt,
            tools:        ASSISTANT_TOOLS,
            model:        settings.assistantModel || 'anthropic/claude-sonnet-4-5',
            apiKey:       settings.openrouterApiKey,
          }),
        })

        const data = await res.json() as {
          choices?: Array<{ message: { role: string; content: string | null; tool_calls?: AssistantToolCall[] } }>
          usage?: { prompt_tokens?: number; completion_tokens?: number; prompt_tokens_details?: { cached_tokens?: number }; cache_read_input_tokens?: number; cache_creation_input_tokens?: number }
          error?: { message?: string }
        }

        if (data.error) throw new Error(data.error.message ?? 'API error')

        // Accumulate usage
        if (data.usage) {
          accUsage.inputTokens      += data.usage.prompt_tokens ?? 0
          accUsage.outputTokens     += data.usage.completion_tokens ?? 0
          accUsage.cacheReadTokens  += data.usage.prompt_tokens_details?.cached_tokens ?? data.usage.cache_read_input_tokens ?? 0
          accUsage.cacheWriteTokens += data.usage.cache_creation_input_tokens ?? 0
        }

        const choice  = data.choices?.[0]
        const message = choice?.message
        if (!message) break

        const toolCalls = message.tool_calls ?? []
        const text      = message.content ?? ''

        // Add assistant message to API history
        apiMessages.current.push({
          role:       'assistant',
          content:    text,
          tool_calls: toolCalls.length ? toolCalls : undefined,
        })

        if (toolCalls.length === 0) {
          // Done — text response
          finalText = text
          break
        }

        // Execute tool calls
        const toolMessages: unknown[] = []
        for (const call of toolCalls) {
          let args: Record<string, unknown> = {}
          try { args = JSON.parse(call.function.arguments) } catch { /* noop */ }

          const result = await executeTool(call.function.name, args)
          const fullResult: AssistantToolResult = { ...result, toolCallId: call.id }
          allToolResults.push(fullResult)

          toolMessages.push({
            role:         'tool',
            tool_call_id: call.id,
            content:      JSON.stringify(result.success ? result.data : { error: result.error }),
          })
        }

        // Add tool results to API history
        apiMessages.current.push(...toolMessages)
      }
    } catch (e) {
      setError(String(e))
      finalText = ''
    }

    // Replace loading bubble with final message
    setMessages((prev) =>
      prev.map((m) =>
        m.id === loadingId
          ? { ...m, content: finalText, isLoading: false, toolResults: allToolResults }
          : m,
      ),
    )

    setUsage(accUsage)
    setThinking(false)
  }, [systemPrompt])

  // ─── Submit ───────────────────────────────────────────────────────────────────

  function handleSubmit() {
    const text = input.trim()
    if (!text || thinking) return
    setInput('')
    runAgent(text)
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
  }

  function handleClear() {
    setMessages([])
    apiMessages.current = []
    setUsage(null)
    setError(null)
  }

  // ─── Render ───────────────────────────────────────────────────────────────────

  const settings     = typeof window !== 'undefined' ? getSettings() : null
  const hasKey       = !!settings?.openrouterApiKey
  const model        = settings?.assistantModel ?? 'anthropic/claude-sonnet-4-5'
  const isAnthropic  = model.startsWith('anthropic/')

  return (
    <div className="flex flex-col h-full bg-canvas">

      {/* Header */}
      <header className="h-[56px] shrink-0 flex items-center justify-between px-6 border-b border-hairline">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center">
            <Bot className="w-3.5 h-3.5 text-primary" />
          </div>
          <span className="text-[15px] font-semibold text-ink">AI Assistant</span>
          <span className="text-[11px] text-muted border border-hairline rounded-full px-2 py-0.5">
            {model.split('/').pop()}
          </span>
          {isAnthropic && (
            <span className="text-[10px] text-green-400 border border-green-500/20 bg-green-500/5 rounded-full px-2 py-0.5 flex items-center gap-1">
              <Zap className="w-2.5 h-2.5" /> Caching on
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {usage && <UsageBadge usage={usage} />}
          {messages.length > 0 && (
            <Button variant="ghost" size="sm" onClick={handleClear}>
              <RotateCcw className="w-3.5 h-3.5" /> Clear
            </Button>
          )}
        </div>
      </header>

      {/* No API key warning */}
      {!hasKey && (
        <div className="mx-6 mt-4 px-4 py-3 rounded-[10px] bg-warning/10 border border-warning/20 text-[12px] text-warning flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          OpenRouter API key not configured.{' '}
          <a href="/settings" className="underline underline-offset-2 hover:text-ink">Go to Settings →</a>
        </div>
      )}

      {/* Chat area */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-6 space-y-5">
        {messages.length === 0 ? (
          /* Empty state */
          <div className="flex flex-col items-center justify-center h-full gap-6 text-center max-w-lg mx-auto">
            <div className="w-16 h-16 rounded-[20px] bg-primary/10 border border-primary/15 flex items-center justify-center">
              <Sparkles className="w-7 h-7 text-primary" />
            </div>
            <div>
              <h2 className="text-[18px] font-semibold text-ink mb-1.5">What can I help with?</h2>
              <p className="text-[13px] text-muted max-w-xs">
                I can create tasks, manage campaigns, qualify leads, and more — just tell me what to do.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s.text}
                  onClick={() => { setInput(s.text); inputRef.current?.focus() }}
                  className="flex items-start gap-2.5 px-3 py-2.5 rounded-[10px] border border-hairline bg-surface text-left hover:border-white/20 hover:bg-surface-raised transition-colors"
                >
                  <span className="text-[16px] leading-none mt-0.5">{s.icon}</span>
                  <span className="text-[12px] text-steel leading-snug">{s.text}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {messages.map((msg) => (
              <MessageBubble key={msg.id} msg={msg} />
            ))}
          </AnimatePresence>
        )}

        {/* Error */}
        {error && (
          <div className="flex items-center gap-2 px-3 py-2.5 rounded-[10px] bg-error/10 border border-error/20 text-[12px] text-error">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
            <button onClick={() => setError(null)} className="ml-auto text-muted hover:text-ink">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Input */}
      <div className="shrink-0 border-t border-hairline bg-canvas px-4 py-4">
        <div className="max-w-4xl mx-auto flex gap-3 items-end">
          <div className="flex-1 rounded-[12px] border border-hairline bg-surface-raised focus-within:border-white/30 transition-colors">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => {
                setInput(e.target.value)
                e.target.style.height = 'auto'
                e.target.style.height = Math.min(e.target.scrollHeight, 160) + 'px'
              }}
              onKeyDown={handleKeyDown}
              placeholder="Ask me to create tasks, manage campaigns, qualify leads…"
              disabled={thinking || !hasKey}
              rows={1}
              className="w-full bg-transparent px-4 py-3 text-[13px] text-ink placeholder:text-muted outline-none resize-none leading-relaxed disabled:opacity-50"
              style={{ height: '44px' }}
            />
            <div className="flex items-center justify-between px-3 pb-2 gap-2">
              <span className="text-[10px] text-muted">Enter to send · Shift+Enter for new line</span>
              {input.length > 0 && (
                <span className="text-[10px] text-muted">{input.length}</span>
              )}
            </div>
          </div>
          <Button
            onClick={handleSubmit}
            disabled={!input.trim() || thinking || !hasKey}
            loading={thinking}
            size="lg"
            className="shrink-0 h-[44px]"
          >
            {thinking ? '' : <Send className="w-4 h-4" />}
          </Button>
        </div>
      </div>
    </div>
  )
}
