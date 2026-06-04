import type { NextRequest } from 'next/server'

export async function POST(req: NextRequest) {
  const apiKey = req.headers.get('x-openrouter-key')
  if (!apiKey) {
    return Response.json({ error: 'OpenRouter API key required' }, { status: 401 })
  }

  const body = await req.json()

  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': req.headers.get('origin') ?? 'http://localhost:3000',
      'X-Title': 'Mail Lead Qualifier',
    },
    body: JSON.stringify(body),
  })

  const data = await res.json()
  return Response.json(data, { status: res.status })
}
