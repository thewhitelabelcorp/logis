export type Role = 'owner' | 'manager' | 'contributor' | 'viewer'

export type ContentType = 'post' | 'email' | 'ad_copy' | 'landing_page' | 'brief' | 'report'
export type Channel = 'linkedin' | 'x' | 'instagram' | 'email' | 'web'
export type ContentStatus = 'draft' | 'review' | 'approved' | 'published' | 'archived'
export type CampaignStatus = 'draft' | 'active' | 'paused' | 'complete'
export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done'
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent'
export type IntegrationStatus = 'connected' | 'disconnected' | 'degraded'
export type IntegrationCategory = 'google' | 'social' | 'email' | 'ai'

export interface Integration {
  id: string
  name: string
  category: IntegrationCategory
  status: IntegrationStatus
  config: Record<string, string>
  connectedAt?: string
  lastSyncAt?: string
  errorMessage?: string
}

export interface User {
  id: string
  name: string
  email: string
  role: Role
  avatarUrl?: string
}

export interface Member extends User {
  tokenBudget: number
  joinedAt: string
}

export interface Task {
  id: string
  title: string
  description: string
  status: TaskStatus
  priority: TaskPriority
  assigneeId: string
  campaignId?: string
  startDate?: string
  dueDate?: string
  createdBy: string
  createdAt: string
  updatedAt: string
}

export interface Brand {
  id: string
  name: string
  primaryColor: string
  voiceNotes: string
  createdAt: string
}

export interface Campaign {
  id: string
  name: string
  brandId: string
  goal: string
  channels: Channel[]
  status: CampaignStatus
  startDate: string
  endDate: string
  tokenBudget: number
  tokensUsed: number
  createdAt: string
  updatedAt: string
}

export interface Content {
  id: string
  campaignId: string
  title: string
  body: string
  type: ContentType
  channel: Channel
  status: ContentStatus
  aiGenerated: boolean
  model?: string
  tokensUsed?: number
  createdBy: string
  createdAt: string
  updatedAt: string
  comments: Comment[]
}

export interface Comment {
  id: string
  authorId: string
  authorName: string
  body: string
  createdAt: string
}

export interface TokenLedgerEntry {
  id: string
  timestamp: string
  userId: string
  userName: string
  model: string
  inputTokens: number
  outputTokens: number
  totalTokens: number
  costUsd: number
  contentId?: string
  campaignId?: string
}

// ─── DAM ──────────────────────────────────────────────────────────────────────

export type AssetType = 'image' | 'video' | 'document' | 'font' | 'audio' | 'other'

export interface Asset {
  id: string
  name: string
  type: AssetType
  mimeType: string
  size: number
  width?: number
  height?: number
  collectionId?: string
  tags: string[]
  thumbnailDataUrl?: string
  createdAt: string
  updatedAt: string
}

export interface AssetCollection {
  id: string
  name: string
  color: string
  createdAt: string
}

export interface CalendarEvent {
  id: string
  title: string
  description?: string
  location?: string
  start: string
  end: string
  allDay?: boolean
  attendees?: string[]
  htmlLink?: string
}

export type LeadStatus = 'hot' | 'spam' | 'pending'

export interface Lead {
  id: string
  emailId: string
  threadId: string
  from: string
  fromEmail: string
  subject: string
  snippet: string
  date: string
  status: LeadStatus
  aiReason?: string
  classifiedAt?: string
}

export interface AppSettings {
  openrouterApiKey: string
  openrouterModel: string
  assistantModel: string
  anthropicApiKey: string
  googleClientId: string
  googleAccessToken?: string
  googleTokenExpiry?: number
  googleUserEmail?: string
  googleUserName?: string
}

// ─── AI Assistant ─────────────────────────────────────────────────────────────

export interface AssistantToolCall {
  id: string
  type: 'function'
  function: { name: string; arguments: string }
}

export interface AssistantToolResult {
  toolCallId: string
  toolName: string
  success: boolean
  data?: unknown
  error?: string
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant' | 'tool_results'
  content: string
  toolCalls?: AssistantToolCall[]
  toolResults?: AssistantToolResult[]
  isLoading?: boolean
}

export interface UsageStats {
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
}

export interface GenerateRequest {
  prompt: string
  model: 'claude-sonnet-4-6' | 'claude-haiku-4-5-20251001'
  campaignId?: string
  brandContext?: string
}

export interface GenerateResponse {
  content: string
  inputTokens: number
  outputTokens: number
  model: string
}
