'use client'

import type { Campaign, Content, TokenLedgerEntry, Brand, User, Member, Task, Integration, Lead, AppSettings, CalendarEvent } from './types'

const KEYS = {
  brands: 'mktgos_brands',
  campaigns: 'mktgos_campaigns',
  content: 'mktgos_content',
  ledger: 'mktgos_ledger',
  user: 'mktgos_user',
  members: 'mktgos_members',
  tasks: 'mktgos_tasks',
  integrations: 'mktgos_integrations',
  leads: 'mktgos_leads',
  settings: 'mktgos_settings',
  calendar: 'mktgos_calendar',
}

function read<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function write<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return
  localStorage.setItem(key, JSON.stringify(value))
}

function uid(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

// ─── User ─────────────────────────────────────────────────────────────────────

const DEFAULT_USER: User = {
  id: 'user_default',
  name: 'Alex Morgan',
  email: 'alex@company.com',
  role: 'owner',
}

export function getUser(): User {
  return read<User>(KEYS.user, DEFAULT_USER)
}

// ─── Members ──────────────────────────────────────────────────────────────────

const DEFAULT_MEMBERS: Member[] = [
  {
    id: 'user_default',
    name: 'Alex Morgan',
    email: 'alex@company.com',
    role: 'owner',
    tokenBudget: 0,
    joinedAt: new Date().toISOString(),
  },
]

export function getMembers(): Member[] {
  return read<Member[]>(KEYS.members, DEFAULT_MEMBERS)
}

export function getMember(id: string): Member | undefined {
  return getMembers().find((m) => m.id === id)
}

export function saveMember(data: Omit<Member, 'id' | 'joinedAt'>): Member {
  const members = getMembers()
  const member: Member = { ...data, id: `user_${uid()}`, joinedAt: new Date().toISOString() }
  write(KEYS.members, [...members, member])
  return member
}

export function updateMember(id: string, patch: Partial<Member>): void {
  write(
    KEYS.members,
    getMembers().map((m) => (m.id === id ? { ...m, ...patch } : m)),
  )
}

export function deleteMember(id: string): void {
  write(KEYS.members, getMembers().filter((m) => m.id !== id))
}

export function getMemberTokenUsage(userId: string): number {
  return getLedger()
    .filter((e) => e.userId === userId)
    .reduce((s, e) => s + e.totalTokens, 0)
}

export function getMemberBudgetStatus(member: Member): 'unlimited' | 'ok' | 'warning' | 'exceeded' {
  if (!member.tokenBudget) return 'unlimited'
  const used = getMemberTokenUsage(member.id)
  const pct = used / member.tokenBudget
  if (pct >= 1) return 'exceeded'
  if (pct >= 0.8) return 'warning'
  return 'ok'
}

// ─── Tasks ────────────────────────────────────────────────────────────────────

export function getTasks(assigneeId?: string): Task[] {
  const all = read<Task[]>(KEYS.tasks, [])
  return assigneeId ? all.filter((t) => t.assigneeId === assigneeId) : all
}

export function getTask(id: string): Task | undefined {
  return read<Task[]>(KEYS.tasks, []).find((t) => t.id === id)
}

export function saveTask(data: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>): Task {
  const now = new Date().toISOString()
  const task: Task = { ...data, id: `task_${uid()}`, createdAt: now, updatedAt: now }
  write(KEYS.tasks, [...read<Task[]>(KEYS.tasks, []), task])
  return task
}

export function updateTask(id: string, patch: Partial<Task>): void {
  write(
    KEYS.tasks,
    read<Task[]>(KEYS.tasks, []).map((t) =>
      t.id === id ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t,
    ),
  )
}

export function deleteTask(id: string): void {
  write(KEYS.tasks, read<Task[]>(KEYS.tasks, []).filter((t) => t.id !== id))
}

// ─── Brands ───────────────────────────────────────────────────────────────────

export function getBrands(): Brand[] {
  return read<Brand[]>(KEYS.brands, [
    {
      id: 'brand_default',
      name: 'Acme Corp',
      primaryColor: '#5645d4',
      voiceNotes: 'Professional, concise, and customer-focused. Avoid jargon.',
      createdAt: new Date().toISOString(),
    },
  ])
}

export function saveBrand(brand: Omit<Brand, 'id' | 'createdAt'>): Brand {
  const brands = getBrands()
  const newBrand: Brand = { ...brand, id: `brand_${uid()}`, createdAt: new Date().toISOString() }
  write(KEYS.brands, [...brands, newBrand])
  return newBrand
}

// ─── Campaigns ────────────────────────────────────────────────────────────────

export function getCampaigns(): Campaign[] {
  return read<Campaign[]>(KEYS.campaigns, [])
}

export function getCampaign(id: string): Campaign | undefined {
  return getCampaigns().find((c) => c.id === id)
}

export function saveCampaign(data: Omit<Campaign, 'id' | 'createdAt' | 'updatedAt' | 'tokensUsed'>): Campaign {
  const campaigns = getCampaigns()
  const now = new Date().toISOString()
  const campaign: Campaign = { ...data, id: `camp_${uid()}`, tokensUsed: 0, createdAt: now, updatedAt: now }
  write(KEYS.campaigns, [...campaigns, campaign])
  return campaign
}

export function updateCampaign(id: string, patch: Partial<Campaign>): void {
  const campaigns = getCampaigns()
  write(
    KEYS.campaigns,
    campaigns.map((c) => (c.id === id ? { ...c, ...patch, updatedAt: new Date().toISOString() } : c)),
  )
}

export function deleteCampaign(id: string): void {
  write(KEYS.campaigns, getCampaigns().filter((c) => c.id !== id))
}

// ─── Content ──────────────────────────────────────────────────────────────────

export function getContent(campaignId?: string): Content[] {
  const all = read<Content[]>(KEYS.content, [])
  return campaignId ? all.filter((c) => c.campaignId === campaignId) : all
}

export function getContentItem(id: string): Content | undefined {
  return read<Content[]>(KEYS.content, []).find((c) => c.id === id)
}

export function saveContent(data: Omit<Content, 'id' | 'createdAt' | 'updatedAt' | 'comments'>): Content {
  const all = read<Content[]>(KEYS.content, [])
  const now = new Date().toISOString()
  const item: Content = { ...data, id: `cont_${uid()}`, comments: [], createdAt: now, updatedAt: now }
  write(KEYS.content, [...all, item])
  return item
}

export function updateContent(id: string, patch: Partial<Content>): void {
  const all = read<Content[]>(KEYS.content, [])
  write(
    KEYS.content,
    all.map((c) => (c.id === id ? { ...c, ...patch, updatedAt: new Date().toISOString() } : c)),
  )
}

export function addComment(contentId: string, authorId: string, authorName: string, body: string): void {
  const all = read<Content[]>(KEYS.content, [])
  write(
    KEYS.content,
    all.map((c) =>
      c.id === contentId
        ? {
            ...c,
            comments: [
              ...c.comments,
              { id: `cmt_${uid()}`, authorId, authorName, body, createdAt: new Date().toISOString() },
            ],
            updatedAt: new Date().toISOString(),
          }
        : c,
    ),
  )
}

// ─── Token Ledger ─────────────────────────────────────────────────────────────

const MODEL_COSTS: Record<string, { input: number; output: number }> = {
  'claude-sonnet-4-6': { input: 0.000003, output: 0.000015 },
  'claude-haiku-4-5-20251001': { input: 0.00000025, output: 0.00000125 },
}

export function getLedger(campaignId?: string): TokenLedgerEntry[] {
  const all = read<TokenLedgerEntry[]>(KEYS.ledger, [])
  return campaignId ? all.filter((e) => e.campaignId === campaignId) : all
}

export function appendLedgerEntry(entry: Omit<TokenLedgerEntry, 'id' | 'costUsd'>): TokenLedgerEntry {
  const rates = MODEL_COSTS[entry.model] ?? { input: 0.000003, output: 0.000015 }
  const costUsd = entry.inputTokens * rates.input + entry.outputTokens * rates.output
  const full: TokenLedgerEntry = { ...entry, id: `ledger_${uid()}`, costUsd }
  const all = read<TokenLedgerEntry[]>(KEYS.ledger, [])
  write(KEYS.ledger, [...all, full])

  if (entry.campaignId) {
    const campaign = getCampaign(entry.campaignId)
    if (campaign) {
      updateCampaign(entry.campaignId, { tokensUsed: campaign.tokensUsed + entry.totalTokens })
    }
  }
  return full
}

export function getCampaignBudgetStatus(campaign: Campaign): 'ok' | 'warning' | 'exceeded' {
  const pct = campaign.tokensUsed / campaign.tokenBudget
  if (pct >= 1) return 'exceeded'
  if (pct >= 0.8) return 'warning'
  return 'ok'
}

// ─── Integrations ─────────────────────────────────────────────────────────────

const DEFAULT_INTEGRATIONS: Integration[] = [
  { id: 'google_drive',     name: 'Google Drive',     category: 'google', status: 'disconnected', config: {} },
  { id: 'google_calendar',  name: 'Google Calendar',  category: 'google', status: 'disconnected', config: {} },
  { id: 'google_analytics', name: 'Google Analytics', category: 'google', status: 'disconnected', config: {} },
  { id: 'linkedin',         name: 'LinkedIn',         category: 'social', status: 'disconnected', config: {} },
  { id: 'x_twitter',        name: 'X (Twitter)',      category: 'social', status: 'disconnected', config: {} },
  { id: 'instagram',        name: 'Instagram',        category: 'social', status: 'disconnected', config: {} },
  { id: 'sendgrid',         name: 'SendGrid',         category: 'email',  status: 'disconnected', config: {} },
  { id: 'resend',           name: 'Resend',           category: 'email',  status: 'disconnected', config: {} },
  { id: 'anthropic',        name: 'Anthropic Claude', category: 'ai',     status: 'disconnected', config: {} },
  { id: 'openai',           name: 'OpenAI',           category: 'ai',     status: 'disconnected', config: {} },
]

export function getIntegrations(): Integration[] {
  return read<Integration[]>(KEYS.integrations, DEFAULT_INTEGRATIONS)
}

export function getIntegration(id: string): Integration | undefined {
  return getIntegrations().find((i) => i.id === id)
}

export function updateIntegration(id: string, patch: Partial<Integration>): void {
  const all = getIntegrations()
  const exists = all.find((i) => i.id === id)
  if (exists) {
    write(KEYS.integrations, all.map((i) => (i.id === id ? { ...i, ...patch } : i)))
  } else {
    write(KEYS.integrations, [...all, { ...DEFAULT_INTEGRATIONS.find((i) => i.id === id)!, ...patch }])
  }
}

export function connectIntegration(id: string, config: Record<string, string>): void {
  updateIntegration(id, {
    status: 'connected',
    config,
    connectedAt: new Date().toISOString(),
    lastSyncAt: new Date().toISOString(),
    errorMessage: undefined,
  })
}

export function disconnectIntegration(id: string): void {
  updateIntegration(id, { status: 'disconnected', config: {}, connectedAt: undefined, lastSyncAt: undefined })
}

// ─── Settings ─────────────────────────────────────────────────────────────────

const DEFAULT_SETTINGS: AppSettings = {
  openrouterApiKey: '',
  openrouterModel: 'openai/gpt-4o-mini',
  assistantModel: 'anthropic/claude-sonnet-4-5',
  anthropicApiKey: '',
  googleClientId: '',
}

export function getSettings(): AppSettings {
  return read<AppSettings>(KEYS.settings, DEFAULT_SETTINGS)
}

export function saveSettings(patch: Partial<AppSettings>): void {
  write(KEYS.settings, { ...getSettings(), ...patch })
}

// ─── Leads ────────────────────────────────────────────────────────────────────

export function getLeads(): Lead[] {
  return read<Lead[]>(KEYS.leads, [])
}

export function saveLeads(leads: Lead[]): void {
  write(KEYS.leads, leads)
}

export function updateLead(id: string, patch: Partial<Lead>): void {
  write(KEYS.leads, getLeads().map((l) => (l.id === id ? { ...l, ...patch } : l)))
}

export function deleteLead(id: string): void {
  write(KEYS.leads, getLeads().filter((l) => l.id !== id))
}

export function deleteLeadsByStatus(status: Lead['status']): void {
  write(KEYS.leads, getLeads().filter((l) => l.status !== status))
}

export function clearLeads(): void {
  write(KEYS.leads, [])
}

// ─── Calendar events cache ────────────────────────────────────────────────────

export function getCalendarEvents(): CalendarEvent[] {
  return read<CalendarEvent[]>(KEYS.calendar, [])
}

export function saveCalendarEvents(events: CalendarEvent[]): void {
  write(KEYS.calendar, events)
}
