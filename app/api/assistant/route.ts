import type { NextRequest } from 'next/server'

const OPENROUTER = 'https://openrouter.ai/api/v1/chat/completions'

export async function POST(req: NextRequest) {
  const { messages, systemPrompt, tools, model, apiKey } = await req.json() as {
    messages:     unknown[]
    systemPrompt: string
    tools:        unknown[]
    model:        string
    apiKey:       string
  }

  if (!apiKey) return Response.json({ error: 'OpenRouter API key not configured' }, { status: 401 })

  const isAnthropic = model.startsWith('anthropic/')

  // Anthropic models support cache_control for prompt caching (5-min TTL).
  // Placing cache_control on the system content means after the first call,
  // subsequent calls in the same conversation reuse the cached system prompt
  // at ~10% of the normal token cost.
  const systemContent = isAnthropic
    ? [{ type: 'text', text: systemPrompt, cache_control: { type: 'ephemeral' } }]
    : systemPrompt

  const body = {
    model,
    messages: [{ role: 'system', content: systemContent }, ...messages],
    tools,
    tool_choice: 'auto',
    max_tokens:  4096,
    temperature: 0.3,
  }

  const res = await fetch(OPENROUTER, {
    method: 'POST',
    headers: {
      Authorization:   `Bearer ${apiKey}`,
      'Content-Type':  'application/json',
      'HTTP-Referer':  req.headers.get('origin') ?? 'http://localhost:3000',
      'X-Title':       'Marketing OS',
    },
    body: JSON.stringify(body),
  })

  const data = await res.json()
  return Response.json(data, { status: res.status })
}
