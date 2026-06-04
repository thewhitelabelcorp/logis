import type { NextRequest } from 'next/server'
import type { GenerateRequest, GenerateResponse } from '@/lib/types'

const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages'

export async function POST(req: NextRequest) {
  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) {
    return Response.json({ error: 'ANTHROPIC_API_KEY not configured' }, { status: 500 })
  }

  let body: GenerateRequest
  try {
    body = await req.json()
  } catch {
    return Response.json({ error: 'Invalid request body' }, { status: 400 })
  }

  const { prompt, model, brandContext } = body

  if (!prompt?.trim()) {
    return Response.json({ error: 'Prompt is required' }, { status: 400 })
  }

  const systemPrompt = brandContext
    ? `You are a professional marketing copywriter. Use the following context for all content you create:\n\n${brandContext}\n\nWrite high-quality, channel-appropriate content that matches the brand voice.`
    : 'You are a professional marketing copywriter. Write high-quality marketing content.'

  const response = await fetch(ANTHROPIC_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: model ?? 'claude-sonnet-4-6',
      max_tokens: 1024,
      system: systemPrompt,
      messages: [{ role: 'user', content: prompt }],
    }),
  })

  if (!response.ok) {
    const err = await response.json().catch(() => ({}))
    const message = (err as { error?: { message?: string } }).error?.message ?? 'Anthropic API error'
    return Response.json({ error: message }, { status: response.status })
  }

  const data = await response.json() as {
    content: Array<{ type: string; text: string }>
    usage: { input_tokens: number; output_tokens: number }
    model: string
  }

  const result: GenerateResponse = {
    content: data.content.filter((b) => b.type === 'text').map((b) => b.text).join(''),
    inputTokens: data.usage.input_tokens,
    outputTokens: data.usage.output_tokens,
    model: data.model,
  }

  return Response.json(result)
}
