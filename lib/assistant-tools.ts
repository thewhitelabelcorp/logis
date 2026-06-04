'use client'

import type { AssistantToolResult, TaskPriority, TaskStatus, CampaignStatus, Channel } from './types'
import {
  saveTask, updateTask, getTasks, getTask,
  saveCampaign, updateCampaign, getCampaigns,
  getMembers,
  getLeads, updateLead,
  getSettings,
} from './store'

// ─── Tool schemas (sent to LLM) ───────────────────────────────────────────────

export const ASSISTANT_TOOLS: unknown[] = [
  {
    type: 'function',
    function: {
      name: 'create_task',
      description: 'Create a new task and optionally assign it to a team member. Use this when the user says to create, add, or make a task.',
      parameters: {
        type: 'object',
        properties: {
          title:       { type: 'string', description: 'Short task title' },
          description: { type: 'string', description: 'Optional longer description' },
          priority:    { type: 'string', enum: ['low', 'medium', 'high', 'urgent'], description: 'Default: medium' },
          status:      { type: 'string', enum: ['todo', 'in_progress', 'review', 'done'], description: 'Default: todo' },
          assignee:    { type: 'string', description: 'Member name or email (partial match ok)' },
          dueDate:     { type: 'string', description: 'YYYY-MM-DD' },
          campaignId:  { type: 'string', description: 'Campaign ID to associate with' },
        },
        required: ['title'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_task',
      description: 'Update an existing task — status, priority, assignee, due date, or title. Use task ID from context.',
      parameters: {
        type: 'object',
        properties: {
          id:       { type: 'string', description: 'Task ID to update' },
          title:    { type: 'string' },
          status:   { type: 'string', enum: ['todo', 'in_progress', 'review', 'done'] },
          priority: { type: 'string', enum: ['low', 'medium', 'high', 'urgent'] },
          assignee: { type: 'string', description: 'Member name or email' },
          dueDate:  { type: 'string', description: 'YYYY-MM-DD' },
        },
        required: ['id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'bulk_create_tasks',
      description: 'Create multiple tasks at once. Use when user asks to break down a project or create a task list.',
      parameters: {
        type: 'object',
        properties: {
          tasks: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title:       { type: 'string' },
                description: { type: 'string' },
                priority:    { type: 'string', enum: ['low', 'medium', 'high', 'urgent'] },
                assignee:    { type: 'string' },
                dueDate:     { type: 'string' },
              },
              required: ['title'],
            },
          },
        },
        required: ['tasks'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_campaign',
      description: 'Create a new marketing campaign with optional channels and goals.',
      parameters: {
        type: 'object',
        properties: {
          name:        { type: 'string' },
          goal:        { type: 'string', description: 'Campaign objective' },
          channels:    { type: 'array', items: { type: 'string', enum: ['linkedin', 'x', 'instagram', 'email', 'web'] } },
          startDate:   { type: 'string', description: 'YYYY-MM-DD' },
          endDate:     { type: 'string', description: 'YYYY-MM-DD' },
          tokenBudget: { type: 'number', description: 'AI token budget, default 100000' },
          status:      { type: 'string', enum: ['draft', 'active', 'paused', 'complete'], description: 'Default: draft' },
        },
        required: ['name'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_campaign',
      description: 'Update a campaign status, goal, or token budget.',
      parameters: {
        type: 'object',
        properties: {
          id:          { type: 'string' },
          status:      { type: 'string', enum: ['draft', 'active', 'paused', 'complete'] },
          goal:        { type: 'string' },
          tokenBudget: { type: 'number' },
        },
        required: ['id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'qualify_lead',
      description: 'Mark a single email lead as hot, spam, or pending.',
      parameters: {
        type: 'object',
        properties: {
          id:     { type: 'string', description: 'Lead ID' },
          status: { type: 'string', enum: ['hot', 'spam', 'pending'] },
          reason: { type: 'string', description: 'Brief explanation' },
        },
        required: ['id', 'status'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'bulk_qualify_leads',
      description: 'Qualify multiple leads at once. Use for batch operations like "mark all newsletter emails as spam".',
      parameters: {
        type: 'object',
        properties: {
          leads: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id:     { type: 'string' },
                status: { type: 'string', enum: ['hot', 'spam', 'pending'] },
                reason: { type: 'string' },
              },
              required: ['id', 'status'],
            },
          },
        },
        required: ['leads'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_data',
      description: 'Fetch current data to answer questions or make decisions. Always call this before bulk operations if you need IDs.',
      parameters: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['tasks', 'campaigns', 'leads', 'members', 'all'] },
        },
        required: ['type'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_calendar_event',
      description: 'Create a Google Calendar event. Use this to schedule meetings, deadlines, or campaign launches. Requires Google account connected in Leads page.',
      parameters: {
        type: 'object',
        properties: {
          title:       { type: 'string', description: 'Event title' },
          description: { type: 'string', description: 'Agenda or notes' },
          start:       { type: 'string', description: 'Start datetime in ISO 8601, e.g. 2026-06-05T10:00:00' },
          end:         { type: 'string', description: 'End datetime ISO 8601. Defaults to 1 hour after start.' },
          location:    { type: 'string', description: 'Physical address or video link' },
          attendees:   { type: 'array', items: { type: 'string' }, description: 'Attendee email addresses' },
          allDay:      { type: 'boolean', description: 'True for all-day events; use YYYY-MM-DD format for start/end' },
        },
        required: ['title', 'start'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_calendar_events',
      description: 'Fetch upcoming Google Calendar events to answer scheduling questions.',
      parameters: {
        type: 'object',
        properties: {
          days: { type: 'number', description: 'Days ahead to fetch (default 7, max 30)' },
        },
      },
    },
  },
]

// ─── Tool execution (client-side, localStorage) ───────────────────────────────

function resolveAssignee(name: string): string | undefined {
  if (!name) return undefined
  const q = name.toLowerCase()
  const members = getMembers()
  const match = members.find(
    (m) => m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q),
  )
  return match?.id
}

type Args = Record<string, unknown>

function execCreateTask(a: Args): AssistantToolResult {
  const assigneeId = a.assignee ? resolveAssignee(a.assignee as string) : undefined
  const members = getMembers()
  const task = saveTask({
    title:       String(a.title ?? ''),
    description: String(a.description ?? ''),
    priority:    (a.priority as TaskPriority) ?? 'medium',
    status:      (a.status as TaskStatus) ?? 'todo',
    assigneeId:  assigneeId ?? members[0]?.id ?? '',
    campaignId:  a.campaignId as string | undefined,
    startDate:   undefined,
    dueDate:     a.dueDate as string | undefined,
    createdBy:   'assistant',
  })
  const assignee = members.find((m) => m.id === task.assigneeId)
  return {
    toolCallId: '', toolName: 'create_task', success: true,
    data: { id: task.id, title: task.title, priority: task.priority, status: task.status, assignee: assignee?.name ?? 'Unassigned', dueDate: task.dueDate },
  }
}

function execUpdateTask(a: Args): AssistantToolResult {
  const id = String(a.id)
  const task = getTask(id)
  if (!task) return { toolCallId: '', toolName: 'update_task', success: false, error: `Task ${id} not found` }
  const assigneeId = a.assignee ? resolveAssignee(a.assignee as string) : undefined
  const patch: Partial<typeof task> = {}
  if (a.title) patch.title = String(a.title)
  if (a.status) patch.status = a.status as TaskStatus
  if (a.priority) patch.priority = a.priority as TaskPriority
  if (assigneeId) patch.assigneeId = assigneeId
  if (a.dueDate) patch.dueDate = String(a.dueDate)
  updateTask(id, patch)
  return { toolCallId: '', toolName: 'update_task', success: true, data: { id, ...patch } }
}

function execBulkCreateTasks(a: Args): AssistantToolResult {
  const list = (a.tasks as Args[]) ?? []
  const created = list.map((t) => {
    const r = execCreateTask(t)
    return r.data
  })
  return { toolCallId: '', toolName: 'bulk_create_tasks', success: true, data: { created: created.length, tasks: created } }
}

function execCreateCampaign(a: Args): AssistantToolResult {
  const campaign = saveCampaign({
    name:        String(a.name ?? ''),
    brandId:     'brand_default',
    goal:        String(a.goal ?? ''),
    channels:    (a.channels as Channel[]) ?? [],
    status:      (a.status as CampaignStatus) ?? 'draft',
    startDate:   String(a.startDate ?? new Date().toISOString().split('T')[0]),
    endDate:     String(a.endDate ?? ''),
    tokenBudget: Number(a.tokenBudget ?? 100000),
  })
  return { toolCallId: '', toolName: 'create_campaign', success: true, data: { id: campaign.id, name: campaign.name, status: campaign.status, channels: campaign.channels } }
}

function execUpdateCampaign(a: Args): AssistantToolResult {
  const id = String(a.id)
  const campaigns = getCampaigns()
  if (!campaigns.find((c) => c.id === id)) return { toolCallId: '', toolName: 'update_campaign', success: false, error: `Campaign ${id} not found` }
  const patch: Record<string, unknown> = {}
  if (a.status) patch.status = a.status
  if (a.goal) patch.goal = a.goal
  if (a.tokenBudget) patch.tokenBudget = a.tokenBudget
  updateCampaign(id, patch as Parameters<typeof updateCampaign>[1])
  return { toolCallId: '', toolName: 'update_campaign', success: true, data: { id, ...patch } }
}

function execQualifyLead(a: Args): AssistantToolResult {
  const id = String(a.id)
  updateLead(id, { status: a.status as 'hot' | 'spam' | 'pending', aiReason: a.reason as string | undefined, classifiedAt: new Date().toISOString() })
  return { toolCallId: '', toolName: 'qualify_lead', success: true, data: { id, status: a.status, reason: a.reason } }
}

function execBulkQualifyLeads(a: Args): AssistantToolResult {
  const list = (a.leads as Args[]) ?? []
  list.forEach((l) => execQualifyLead(l))
  return { toolCallId: '', toolName: 'bulk_qualify_leads', success: true, data: { count: list.length, status: list[0]?.status } }
}

function execGetData(a: Args): AssistantToolResult {
  const type = String(a.type)
  let data: unknown
  if (type === 'tasks' || type === 'all') {
    const members = getMembers()
    data = getTasks().map((t) => ({ ...t, assigneeName: members.find((m) => m.id === t.assigneeId)?.name }))
  }
  if (type === 'campaigns') data = getCampaigns()
  if (type === 'leads') data = getLeads().slice(0, 30)
  if (type === 'members') data = getMembers()
  if (type === 'all') {
    const members = getMembers()
    data = {
      tasks:     getTasks().map((t) => ({ ...t, assigneeName: members.find((m) => m.id === t.assigneeId)?.name })),
      campaigns: getCampaigns(),
      leads:     getLeads().slice(0, 20),
      members,
    }
  }
  return { toolCallId: '', toolName: 'get_data', success: true, data }
}

// ─── Calendar tool execution (async — calls Google Calendar API) ──────────────

async function execCreateCalendarEvent(a: Args): Promise<Omit<AssistantToolResult, 'toolCallId'>> {
  const settings = getSettings()
  const token = settings.googleAccessToken
  if (!token) return { toolName: 'create_calendar_event', success: false, error: 'Google not connected. Connect in the Leads page first.' }

  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
  const startDt = new Date(String(a.start))
  const endDt   = a.end ? new Date(String(a.end)) : new Date(startDt.getTime() + 60 * 60 * 1000)

  const body: Record<string, unknown> = {
    summary:     a.title,
    description: a.description ?? '',
    location:    a.location ?? '',
    start: a.allDay
      ? { date: String(a.start).split('T')[0] }
      : { dateTime: startDt.toISOString(), timeZone: tz },
    end: a.allDay
      ? { date: (a.end ? String(a.end) : String(a.start)).split('T')[0] }
      : { dateTime: endDt.toISOString(), timeZone: tz },
    attendees: (a.attendees as string[] ?? []).map((email) => ({ email })),
  }

  const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

  if (!res.ok) {
    const err = await res.json() as { error?: { message?: string } }
    return { toolName: 'create_calendar_event', success: false, error: err.error?.message ?? `Calendar API error (${res.status})` }
  }

  const event = await res.json() as { id: string; summary: string; start: { dateTime?: string; date?: string }; htmlLink: string }
  return {
    toolName: 'create_calendar_event',
    success:  true,
    data: { id: event.id, title: event.summary, start: event.start.dateTime ?? event.start.date, link: event.htmlLink },
  }
}

async function execGetCalendarEvents(a: Args): Promise<Omit<AssistantToolResult, 'toolCallId'>> {
  const settings = getSettings()
  const token = settings.googleAccessToken
  if (!token) return { toolName: 'get_calendar_events', success: false, error: 'Google not connected' }

  const days    = Math.min(Number(a.days ?? 7), 30)
  const timeMin = new Date().toISOString()
  const timeMax = new Date(Date.now() + days * 86_400_000).toISOString()

  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(timeMin)}&timeMax=${encodeURIComponent(timeMax)}&singleEvents=true&orderBy=startTime&maxResults=20`,
    { headers: { Authorization: `Bearer ${token}` } },
  )

  if (!res.ok) {
    const err = await res.json() as { error?: { message?: string } }
    return { toolName: 'get_calendar_events', success: false, error: err.error?.message ?? 'Calendar API error' }
  }

  type GEvent = { id: string; summary: string; start: { dateTime?: string; date?: string }; end: { dateTime?: string; date?: string }; description?: string; location?: string }
  const data   = await res.json() as { items: GEvent[] }
  const events = (data.items ?? []).map((e) => ({
    id: e.id, title: e.summary,
    start: e.start.dateTime ?? e.start.date,
    end:   e.end.dateTime ?? e.end.date,
    description: e.description, location: e.location,
  }))

  return { toolName: 'get_calendar_events', success: true, data: { events, count: events.length } }
}

export async function executeTool(name: string, args: Args): Promise<Omit<AssistantToolResult, 'toolCallId'>> {
  try {
    switch (name) {
      case 'create_task':           return execCreateTask(args)
      case 'update_task':           return execUpdateTask(args)
      case 'bulk_create_tasks':     return execBulkCreateTasks(args)
      case 'create_campaign':       return execCreateCampaign(args)
      case 'update_campaign':       return execUpdateCampaign(args)
      case 'qualify_lead':          return execQualifyLead(args)
      case 'bulk_qualify_leads':    return execBulkQualifyLeads(args)
      case 'get_data':              return execGetData(args)
      case 'create_calendar_event': return await execCreateCalendarEvent(args)
      case 'get_calendar_events':   return await execGetCalendarEvents(args)
      default: return { toolName: name, success: false, error: `Unknown tool: ${name}` }
    }
  } catch (e) {
    return { toolName: name, success: false, error: String(e) }
  }
}

// ─── System prompt ────────────────────────────────────────────────────────────

export function buildSystemPrompt(contextSnapshot: string): string {
  return `You are an AI assistant embedded in a marketing operations platform. Help users manage tasks, campaigns, and leads.

BEHAVIOR:
- Be concise — confirm actions in 1-2 sentences max.
- Always use tools to perform actions — don't say you'll do something, just do it.
- For bulk operations, call get_data first to get IDs, then act.
- When creating tasks from a project, create all sub-tasks in one bulk_create_tasks call.
- Today: ${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}.

CURRENT PLATFORM DATA:
${contextSnapshot}`
}

// ─── Context snapshot for system prompt ───────────────────────────────────────

export function buildContextSnapshot(): string {
  const members  = getMembers()
  const tasks    = getTasks().map((t) => ({ id: t.id, title: t.title, status: t.status, priority: t.priority, assignee: members.find((m) => m.id === t.assigneeId)?.name ?? 'unassigned', dueDate: t.dueDate ?? null }))
  const campaigns = getCampaigns().map((c) => ({ id: c.id, name: c.name, status: c.status, goal: c.goal, channels: c.channels }))
  const leads    = getLeads().slice(0, 30).map((l) => ({ id: l.id, from: l.fromEmail, subject: l.subject, status: l.status }))

  return [
    `## Members (${members.length})`,
    JSON.stringify(members.map((m) => ({ id: m.id, name: m.name, email: m.email, role: m.role })), null, 2),
    `\n## Tasks (${tasks.length})`,
    JSON.stringify(tasks, null, 2),
    `\n## Campaigns (${campaigns.length})`,
    JSON.stringify(campaigns, null, 2),
    `\n## Recent Leads (${leads.length})`,
    JSON.stringify(leads, null, 2),
  ].join('\n')
}
