import type { GenerateResponse } from './types'

const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

async function tauriFetch(url: string, init: RequestInit): Promise<Response> {
  if (isTauri) {
    const { fetch: pluginFetch } = await import('@tauri-apps/plugin-http')
    return pluginFetch(url, init)
  }
  return globalThis.fetch(url, init)
}

// ─── Assistant (OpenRouter) ───────────────────────────────────────────────────

export interface AssistantParams {
  messages: unknown[]
  systemPrompt: string
  tools: unknown[]
  model: string
  apiKey: string
}

export async function callAssistantAPI(params: AssistantParams): Promise<Response> {
  if (isTauri) {
    const isAnthropic = params.model.startsWith('anthropic/')
    const systemContent = isAnthropic
      ? [{ type: 'text', text: params.systemPrompt, cache_control: { type: 'ephemeral' } }]
      : params.systemPrompt

    return tauriFetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://logis.app',
        'X-Title': 'Marketing OS',
      },
      body: JSON.stringify({
        model: params.model,
        messages: [{ role: 'system', content: systemContent }, ...params.messages],
        tools: params.tools,
        tool_choice: 'auto',
        max_tokens: 4096,
        temperature: 0.3,
      }),
    })
  }

  return fetch('/api/assistant', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  })
}

// ─── Lead Classify (OpenRouter) ───────────────────────────────────────────────

export interface ClassifyParams {
  apiKey: string
  model: string
  messages: unknown[]
  response_format?: unknown
}

export async function callClassifyAPI(params: ClassifyParams): Promise<Response> {
  if (isTauri) {
    return tauriFetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://logis.app',
        'X-Title': 'Mail Lead Qualifier',
      },
      body: JSON.stringify({
        model: params.model,
        messages: params.messages,
        response_format: params.response_format,
      }),
    })
  }

  return fetch('/api/classify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-openrouter-key': params.apiKey,
    },
    body: JSON.stringify({
      model: params.model,
      messages: params.messages,
      response_format: params.response_format,
    }),
  })
}

// ─── Content Generation (Anthropic direct in Tauri, proxy in browser) ────────

export interface GenerateParams {
  prompt: string
  model: string
  brandContext?: string
  anthropicApiKey: string
}

export async function callGenerateAPI(params: GenerateParams): Promise<GenerateResponse> {
  if (isTauri) {
    const systemPrompt = params.brandContext
      ? `You are a professional marketing copywriter. Use the following context for all content you create:\n\n${params.brandContext}\n\nWrite high-quality, channel-appropriate content that matches the brand voice.`
      : 'You are a professional marketing copywriter. Write high-quality marketing content.'

    const res = await tauriFetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': params.anthropicApiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: params.model,
        max_tokens: 1024,
        system: systemPrompt,
        messages: [{ role: 'user', content: params.prompt }],
      }),
    })

    if (!res.ok) {
      const err = await res.json().catch(() => ({})) as { error?: { message?: string } }
      throw new Error(err.error?.message ?? 'Anthropic API error')
    }

    const data = await res.json() as {
      content: Array<{ type: string; text: string }>
      usage: { input_tokens: number; output_tokens: number }
      model: string
    }

    return {
      content: data.content.filter((b) => b.type === 'text').map((b) => b.text).join(''),
      inputTokens: data.usage.input_tokens,
      outputTokens: data.usage.output_tokens,
      model: data.model,
    }
  }

  const res = await fetch('/api/ai/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt: params.prompt,
      model: params.model,
      brandContext: params.brandContext,
    }),
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Generation failed' })) as { error?: string }
    throw new Error(err.error ?? 'Generation failed')
  }

  return res.json() as Promise<GenerateResponse>
}
