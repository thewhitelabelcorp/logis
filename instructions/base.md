# Marketing OS — In-House Team Platform

**Purpose:** Single platform for an in-house marketing team to manage campaigns, consume AI tools, control token spend, run automations, and connect third-party integrations — all under one governance layer.

**Stack:** Next.js 16 · React 19 · TypeScript · Tailwind 4 · D3 · PostgreSQL · Redis

---

## Core Domain Model

These are the first-class entities. Everything else references them.

```
Team
  └── Members (role: owner | manager | contributor | viewer)

Brand
  ├── Guidelines (voice, colors, logo assets)
  └── Channels (social handles, email lists, domains)

Campaign
  ├── belongs_to: Brand
  ├── Status: draft | active | paused | complete
  ├── Timeline: start_date, end_date, milestones[]
  ├── Assets[] → linked Content nodes
  └── Budget: allocated_tokens, allocated_spend

Content
  ├── Type: post | email | ad_copy | landing_page | brief | report
  ├── Channel: linkedin | x | instagram | email | web
  ├── Status: draft | review | approved | published | archived
  ├── AI-generated: boolean + model + tokens_used
  └── Linked_Campaign: Campaign.id

Workflow
  ├── Trigger: schedule | webhook | manual | event
  ├── Steps: Action[]
  └── Linked_Campaign: Campaign.id (optional)
```

---

## Phase 1: Foundation — Team, Brand & Campaign Management

### 1.1 Authentication & Team Roles

- Auth via Google OAuth2 (SSO for corporate Google Workspace accounts)
- Role-based access control enforced at API and UI layer:
  - `owner` — full admin, billing, user management
  - `manager` — create/edit campaigns, approve content, manage budgets
  - `contributor` — create/edit own content, run AI tools within budget
  - `viewer` — read-only across all resources
- Invitation flow: email invite → role assignment → workspace join

### 1.2 Brand Workspace

- Brand profile: name, logo, primary/secondary colors, tone-of-voice notes
- Channel registry: connect and label social handles, domains, mailing lists
- Brand guidelines stored as structured Markdown (referenced in AI prompts)
- Multiple brands supported (one team can manage N brands)

### 1.3 Campaign Planner

- Create campaign with: name, brand, goal, channels, date range, token budget
- Campaign board view (kanban by status) + calendar timeline view (D3)
- Milestone tracker within each campaign
- Link content assets and workflows to a campaign
- Campaign archive with searchable history

---

## Phase 2: AI Content Studio

### 2.1 Content Generation Interface

- Prompt input with context injection: active brand guidelines + campaign brief auto-appended
- Model selector: choose between configured LLM endpoints (Anthropic Claude, OpenAI GPT)
- Real-time token counter shown before and after generation
- Output types: long-form copy, social post, email, ad headline, image prompt
- Save generated output directly as a `Content` node linked to active campaign

### 2.2 Content Review & Approval Workflow

- Generated content enters `review` state by default
- Manager/owner approves → status moves to `approved`
- Inline comment thread on each content item
- Version history: every edit or regeneration tracked
- Approval notifications via in-app + email

### 2.3 Prompt Template Library

- Reusable prompt templates scoped to: brand, content type, channel
- Templates owned by managers; contributors can use but not edit
- Template variables: `{{brand_name}}`, `{{campaign_goal}}`, `{{tone}}`, `{{channel}}`
- Usage tracking per template (how often used, avg tokens consumed)

### 2.4 Brand-Aware Context Injection

- Pre-prompt builder pulls: brand guidelines + active campaign brief + channel constraints
- Injected silently before user prompt — visible in "Context Preview" toggle
- Context length budgeted separately from generation tokens

---

## Phase 3: AI Token Governance

### 3.1 Token Ledger

- Every AI call logged: timestamp, user, model, input tokens, output tokens, cost (USD)
- Ledger entries linked to: content item, campaign, and user
- Immutable — entries cannot be edited or deleted post-write

### 3.2 Budget Allocation

- Owner sets monthly token budgets at two levels:
  - **Team-wide** hard cap
  - **Per-campaign** allocation (drawn from team pool)
- Manager can sub-allocate campaign budget to individual contributors
- Budget UI shows: allocated / consumed / remaining as live gauges

### 3.3 Throttle & Alert Engine

- 80% threshold → alert webhook fires (in-app notification + email to manager)
- 100% threshold → contributor's AI generation locked for that campaign/period
- Owner retains override capability to unlock or increase budget mid-period
- Throttle state visible to contributor with reason and remaining budget

### 3.4 Token Analytics Dashboard

- Spend by: user · campaign · brand · model · content type · date range
- Daily/weekly/monthly burn rate charts (D3 line + bar)
- Top consumers ranked table
- Cost projection: current burn rate extrapolated to end of billing period
- Export: CSV download of raw ledger for any date range

---

## Phase 4: Automations Engine

### 4.1 Workflow Builder

- Visual step-builder (no-code):
  - **Trigger:** cron schedule | campaign status change | content approval | webhook
  - **Actions:** generate content | post to channel | send email | update content status | notify team member | call external webhook
- Workflows scoped to a campaign or team-wide
- Draft → test → activate lifecycle; deactivate without deleting

### 4.2 Scheduling & Publishing Queue

- Calendar queue showing all scheduled content per channel
- Bulk schedule: select approved content → assign publish times
- Publishing worker runs as background job (BullMQ or similar)
- Retry logic: 3 attempts with exponential backoff on API failure
- Post-publish: status update + engagement URL stored on content item

### 4.3 Approval-Gated Publishing

- Workflow step: "require approval before publish"
- Approved content enters queue; unapproved is blocked
- Manager receives approval request with preview and one-click approve/reject

### 4.4 Webhook Registry

- Register inbound webhooks (e.g., receive from external CMS, Zapier)
- Register outbound webhooks (fire on: content approved, campaign complete, budget alert)
- Per-webhook: secret signing key, event filter, payload log (last 50 calls)

---

## Phase 5: Tool Integrations

### 5.1 Google Workspace

- **Google Drive:** browse team Drive, export generated content as Google Docs, sync approved assets
- **Google Calendar:** push campaign milestones + scheduled posts as calendar events
- **Google Analytics 4:** ingest UTM-tagged traffic data, map conversions back to campaigns

### 5.2 Social Publishing

- **LinkedIn:** post text + image via LinkedIn API; OAuth per user or service account
- **X (Twitter):** post via X API v2; supports thread scheduling
- **Instagram:** post via Meta Graph API (image + caption); requires Business account
- Per-channel: connection status, token expiry alerts, last post timestamp

### 5.3 Email Marketing

- **SendGrid / Resend:** send campaign emails via SMTP or API
- Template renderer: populate HTML email templates with content node data
- Sequence support: multi-step drip campaigns with delay between steps
- Delivery tracking: open rate, click rate pulled back into campaign analytics

### 5.4 Integration Health Dashboard

- Status page: each connected integration shown as connected | degraded | disconnected
- Last successful sync timestamp per integration
- Error log: last 20 failures per integration with raw API error message
- Re-auth flow surfaced inline when tokens expire

---

## Phase 6: Reporting & Observability

### 6.1 Campaign Performance Report

- Per-campaign summary: content produced · AI spend · posts published · engagement (from GA4 + social APIs)
- Automated report generation on campaign close (AI summarises performance)
- PDF export of report

### 6.2 Team Productivity Metrics

- Content created per user per period
- Approval turnaround time (content created → approved)
- Automation success rate (workflows completed vs. failed)

### 6.3 DLP & Security Audit Log

- Inspect prompt strings for PII (credit cards, passwords, personal emails) before sending to external LLMs
- Block and log any prompt that triggers DLP rules
- Immutable audit log: user · action · timestamp · resource for all write operations
- Audit log visible to owner only; exportable as CSV

---

## Frontend Design System

### Color Tokens

```json
{
  "primary": "#5645d4",
  "primary-hover": "#4534b3",
  "primary-pressed": "#3a2a99",
  "brand-navy": "#0a1530",
  "brand-navy-deep": "#070f24",
  "canvas": "#ffffff",
  "surface": "#f6f5f4",
  "surface-raised": "#ffffff",
  "hairline": "#e5e3df",
  "ink": "#1a1a1a",
  "charcoal": "#37352f",
  "steel": "#787671",
  "muted": "#b2b0ad",
  "success": "#22c55e",
  "warning": "#f59e0b",
  "error": "#ef4444",
  "info": "#3b82f6"
}
```

### Typography Scale

```
Display:  32px / 700 / -0.02em
H1:       24px / 700 / -0.01em
H2:       20px / 600 / -0.01em
H3:       16px / 600 / 0
Body:     14px / 400 / 0
Small:    12px / 400 / 0
Label:    11px / 500 / 0.06em uppercase
```

### Spacing & Radius

```
Base unit: 4px
Radius: sm=4px  md=8px  lg=12px  xl=16px  full=9999px
Shadows: sm / md / lg (light elevation system)
```

### Core Components

- `Button` — primary · secondary · ghost · destructive; sm · md · lg sizes
- `Badge` — status colors mapped to campaign/content statuses
- `Card` — surface + hairline border + md radius; raised variant
- `Input / Textarea` — controlled; error state with message
- `Select / Combobox` — searchable for model/brand/campaign selectors
- `Table` — sortable columns, row actions, pagination
- `Modal` — focus-trapped; sm · md · lg widths
- `Toast` — success · warning · error · info; top-right stack
- `Gauge` — D3-based token budget visualization
- `Timeline` — D3-based campaign calendar
- `Graph` — D3 force-directed for knowledge graph view

### Layout

- Sidebar nav (240px fixed) + top bar (56px) + content area (flex-1)
- Sidebar items: Dashboard · Campaigns · Content · AI Studio · Automations · Integrations · Analytics · Settings
- Mobile: sidebar collapses to bottom tab bar (owner/manager only on desktop)

---

## MVP Scope (Ship First)

1. Auth (Google OAuth) + team roles
2. Brand workspace + one campaign CRUD
3. AI content generation with token logging
4. Token budget per campaign with 80%/100% alerts
5. Content approval workflow (draft → review → approved)
6. Design system foundation (tokens + 5 core components)

Everything else is post-MVP.
