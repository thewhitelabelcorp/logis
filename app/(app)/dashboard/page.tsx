'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import {
  Users, CheckSquare, AlertTriangle, CalendarDays, Flame, Megaphone,
  TrendingUp, Clock, ArrowRight,
} from 'lucide-react'
import { Topbar } from '@/components/layout/Topbar'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import {
  getCampaigns, getCampaignBudgetStatus, getLedger, getContent,
  getMembers, getTasks, getLeads, getCalendarEvents,
} from '@/lib/store'
import type { Campaign, Member, Task, CalendarEvent } from '@/lib/types'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function initials(name: string) {
  return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
}

function isToday(iso: string): boolean {
  const d = new Date(iso)
  const t = new Date()
  return d.getFullYear() === t.getFullYear() && d.getMonth() === t.getMonth() && d.getDate() === t.getDate()
}

function isOverdue(dueDate: string | undefined): boolean {
  if (!dueDate) return false
  return new Date(dueDate) < new Date()
}

function fmtTime(iso: string): string {
  if (iso.length === 10) return 'All day'
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

// ─── Stat card ────────────────────────────────────────────────────────────────

function StatCard({
  label, value, sub, href, icon, accent,
}: {
  label: string; value: string | number; sub?: string
  href: string; icon: React.ReactNode; accent: string
}) {
  return (
    <Link href={href}>
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="group rounded-[14px] border border-hairline bg-surface-raised p-4 hover:border-black/12 transition-colors cursor-pointer"
      >
        <div className="flex items-start justify-between mb-3">
          <div className={`w-8 h-8 rounded-[8px] flex items-center justify-center ${accent}`}>
            {icon}
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-muted opacity-0 group-hover:opacity-100 transition-opacity" />
        </div>
        <div className="text-[26px] font-bold text-ink leading-none mb-1">{value}</div>
        <div className="text-[11px] font-medium text-steel uppercase tracking-wide">{label}</div>
        {sub && <div className="text-[11px] text-muted mt-0.5">{sub}</div>}
      </motion.div>
    </Link>
  )
}

// ─── Section header ────────────────────────────────────────────────────────────

function SectionHeader({ title, href, linkLabel = 'View all' }: { title: string; href?: string; linkLabel?: string }) {
  return (
    <div className="flex items-center justify-between mb-4">
      <h2 className="text-[13px] font-semibold text-ink">{title}</h2>
      {href && (
        <Link href={href} className="text-[11px] text-muted hover:text-ink transition-colors flex items-center gap-1">
          {linkLabel} <ArrowRight className="w-3 h-3" />
        </Link>
      )}
    </div>
  )
}

// ─── Task pipeline mini-view ──────────────────────────────────────────────────

const PIPELINE = [
  { status: 'todo' as const, label: 'To Do', color: 'bg-steel' },
  { status: 'in_progress' as const, label: 'In Progress', color: 'bg-info' },
  { status: 'review' as const, label: 'Review', color: 'bg-warning' },
  { status: 'done' as const, label: 'Done', color: 'bg-success' },
]

function TaskPipeline({ tasks }: { tasks: Task[] }) {
  const total = tasks.length || 1
  return (
    <div className="space-y-3">
      {PIPELINE.map(({ status, label, color }) => {
        const count = tasks.filter((t) => t.status === status).length
        const pct = Math.round((count / total) * 100)
        return (
          <div key={status}>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[12px] text-steel">{label}</span>
              <span className="text-[12px] font-semibold text-ink">{count}</span>
            </div>
            <div className="w-full h-1.5 bg-hairline rounded-full overflow-hidden">
              <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${pct}%` }} />
            </div>
          </div>
        )
      })}
      <div className="pt-2 border-t border-hairline flex items-center justify-between text-[11px] text-muted">
        <span>{tasks.length} total</span>
        <span>{tasks.filter((t) => t.status === 'done').length} completed</span>
      </div>
    </div>
  )
}

// ─── Team member row ──────────────────────────────────────────────────────────

function MemberRow({ member, taskCount, overdueCount }: { member: Member; taskCount: number; overdueCount: number }) {
  return (
    <div className="flex items-center gap-3 py-2.5 border-b border-hairline last:border-0">
      <div className="w-8 h-8 rounded-full bg-black/8 flex items-center justify-center text-[11px] font-bold text-ink shrink-0">
        {initials(member.name)}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-[13px] font-medium text-ink truncate">{member.name}</div>
        <div className="text-[11px] text-muted capitalize">{member.role}</div>
      </div>
      <div className="text-right shrink-0">
        <div className="text-[13px] font-semibold text-ink">{taskCount}</div>
        <div className="text-[10px] text-muted">tasks</div>
      </div>
      {overdueCount > 0 && (
        <div className="flex items-center gap-1 text-[11px] text-error shrink-0">
          <AlertTriangle className="w-3 h-3" />
          {overdueCount}
        </div>
      )}
    </div>
  )
}

// ─── Today's event row ────────────────────────────────────────────────────────

function ScheduleItem({ title, time, type }: { title: string; time: string; type: 'meeting' | 'task' }) {
  return (
    <div className="flex items-center gap-3 py-2 border-b border-hairline last:border-0">
      <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${type === 'meeting' ? 'bg-info' : 'bg-warning'}`} />
      <div className="flex-1 min-w-0">
        <div className="text-[13px] text-ink truncate">{title}</div>
      </div>
      <span className="text-[11px] text-muted shrink-0">{time}</span>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const [campaigns, setCampaigns]     = useState<Campaign[]>([])
  const [members, setMembers]         = useState<Member[]>([])
  const [tasks, setTasks]             = useState<Task[]>([])
  const [leads, setLeads]             = useState<ReturnType<typeof getLeads>>([])
  const [meetings, setMeetings]       = useState<CalendarEvent[]>([])
  const [totalCost, setTotalCost]     = useState(0)

  useEffect(() => {
    const c  = getCampaigns()
    const m  = getMembers()
    const t  = getTasks()
    const l  = getLeads()
    const ev = getCalendarEvents()
    const ledger = getLedger()

    setCampaigns(c)
    setMembers(m)
    setTasks(t)
    setLeads(l)
    setMeetings(ev.filter((e) => isToday(e.start)))
    setTotalCost(ledger.reduce((s, e) => s + e.costUsd, 0))
  }, [])

  // ── Derived ──────────────────────────────────────────────────────────────────

  const activeCampaigns  = campaigns.filter((c) => c.status === 'active')
  const openTasks        = tasks.filter((t) => t.status !== 'done')
  const overdueTasks     = tasks.filter((t) => t.status !== 'done' && isOverdue(t.dueDate))
  const hotLeads         = leads.filter((l) => l.status === 'hot')
  const pendingReview    = getContent().filter((c) => c.status === 'review')

  const tasksDueToday    = tasks.filter((t) => t.dueDate && isToday(t.dueDate) && t.status !== 'done')

  const scheduleItems = [
    ...meetings.map((e) => ({ title: e.title, time: fmtTime(e.start), type: 'meeting' as const, sort: e.start })),
    ...tasksDueToday.map((t) => ({ title: t.title, time: 'Due today', type: 'task' as const, sort: t.dueDate! })),
  ].sort((a, b) => a.sort.localeCompare(b.sort))

  // Member task stats
  const memberStats = members.map((m) => ({
    member: m,
    taskCount:   tasks.filter((t) => t.assigneeId === m.id && t.status !== 'done').length,
    overdueCount: tasks.filter((t) => t.assigneeId === m.id && t.status !== 'done' && isOverdue(t.dueDate)).length,
  })).sort((a, b) => b.taskCount - a.taskCount)

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <>
      <Topbar title="Dashboard" />
      <div className="flex-1 overflow-y-auto p-6 space-y-6">

        {/* ── Stat cards ── */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <StatCard
            label="Employees"
            value={members.length}
            sub={`${memberStats.filter((m) => m.taskCount > 0).length} active`}
            href="/members"
            accent="bg-purple-500/15 text-purple-400"
            icon={<Users className="w-4 h-4" />}
          />
          <StatCard
            label="Open Tasks"
            value={openTasks.length}
            sub={`${tasks.filter((t) => t.status === 'done').length} done`}
            href="/tasks"
            accent="bg-blue-500/15 text-blue-400"
            icon={<CheckSquare className="w-4 h-4" />}
          />
          <StatCard
            label="Overdue"
            value={overdueTasks.length}
            sub={overdueTasks.length > 0 ? 'Need attention' : 'All on track'}
            href="/tasks"
            accent={overdueTasks.length > 0 ? 'bg-error/15 text-error' : 'bg-success/15 text-success'}
            icon={<AlertTriangle className="w-4 h-4" />}
          />
          <StatCard
            label="Today's Meetings"
            value={meetings.length}
            sub={meetings.length > 0 ? meetings[0].title.slice(0, 20) + (meetings[0].title.length > 20 ? '…' : '') : 'Calendar clear'}
            href="/calendar"
            accent="bg-info/15 text-info"
            icon={<CalendarDays className="w-4 h-4" />}
          />
          <StatCard
            label="Hot Leads"
            value={hotLeads.length}
            sub={`${leads.filter((l) => l.status === 'pending').length} pending`}
            href="/leads"
            accent="bg-orange-500/15 text-orange-400"
            icon={<Flame className="w-4 h-4" />}
          />
          <StatCard
            label="Campaigns"
            value={activeCampaigns.length}
            sub={`$${totalCost.toFixed(3)} AI spend`}
            href="/campaigns"
            accent="bg-green-500/15 text-green-400"
            icon={<Megaphone className="w-4 h-4" />}
          />
        </div>

        {/* ── Row 2: Task pipeline + Team ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card raised>
            <SectionHeader title="Task Pipeline" href="/tasks" />
            {tasks.length === 0 ? (
              <p className="text-[13px] text-muted text-center py-6">No tasks yet</p>
            ) : (
              <TaskPipeline tasks={tasks} />
            )}
          </Card>

          <Card raised>
            <SectionHeader title="Team" href="/members" />
            {members.length === 0 ? (
              <p className="text-[13px] text-muted text-center py-6">No members yet</p>
            ) : (
              <div>
                {memberStats.slice(0, 5).map(({ member, taskCount, overdueCount }) => (
                  <MemberRow
                    key={member.id}
                    member={member}
                    taskCount={taskCount}
                    overdueCount={overdueCount}
                  />
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* ── Row 3: Today's schedule + Leads ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card raised>
            <SectionHeader title="Today's Schedule" href="/calendar" />
            {scheduleItems.length === 0 ? (
              <div className="text-center py-6">
                <Clock className="w-8 h-8 text-muted mx-auto mb-2" />
                <p className="text-[13px] text-muted">Nothing scheduled today</p>
              </div>
            ) : (
              <div>
                {scheduleItems.slice(0, 7).map((item, i) => (
                  <ScheduleItem key={i} title={item.title} time={item.time} type={item.type} />
                ))}
              </div>
            )}
            <div className="mt-3 pt-3 border-t border-hairline flex gap-4 text-[11px] text-muted">
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-info" />Meetings ({meetings.length})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-warning" />Due today ({tasksDueToday.length})
              </span>
            </div>
          </Card>

          <Card raised>
            <SectionHeader title="Leads Overview" href="/leads" />
            <div className="grid grid-cols-3 gap-3 mb-4">
              {[
                { label: 'Hot', count: leads.filter((l) => l.status === 'hot').length, color: 'text-orange-400 bg-orange-500/10 border-orange-500/20' },
                { label: 'Pending', count: leads.filter((l) => l.status === 'pending').length, color: 'text-steel bg-surface border-hairline' },
                { label: 'Spam', count: leads.filter((l) => l.status === 'spam').length, color: 'text-red-400 bg-red-500/10 border-red-500/20' },
              ].map(({ label, count, color }) => (
                <div key={label} className={`rounded-[10px] border p-3 text-center ${color}`}>
                  <div className="text-[22px] font-bold leading-none mb-1">{count}</div>
                  <div className="text-[10px] font-medium uppercase tracking-wide">{label}</div>
                </div>
              ))}
            </div>
            {hotLeads.length > 0 && (
              <div>
                <div className="text-[10px] uppercase tracking-wide text-muted mb-2">Recent hot leads</div>
                {hotLeads.slice(0, 4).map((l) => (
                  <div key={l.id} className="flex items-center justify-between py-1.5 border-b border-hairline last:border-0">
                    <div className="min-w-0">
                      <div className="text-[12px] font-medium text-ink truncate">{l.subject || '(no subject)'}</div>
                      <div className="text-[10px] text-muted truncate">{l.fromEmail}</div>
                    </div>
                    <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-orange-500/10 border border-orange-500/20 text-orange-400 font-medium uppercase tracking-wide shrink-0 ml-2">
                      Hot
                    </span>
                  </div>
                ))}
              </div>
            )}
            {leads.length === 0 && (
              <p className="text-[13px] text-muted text-center py-6">No leads synced yet</p>
            )}
          </Card>
        </div>

        {/* ── Row 4: Active campaigns ── */}
        <Card raised>
          <SectionHeader title="Active Campaigns" href="/campaigns" />
          {activeCampaigns.length === 0 ? (
            <p className="text-[13px] text-muted py-4 text-center">No active campaigns</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {activeCampaigns.slice(0, 6).map((c) => {
                const budgetStatus = getCampaignBudgetStatus(c)
                const pct = Math.min((c.tokensUsed / c.tokenBudget) * 100, 100)
                return (
                  <Link key={c.id} href={`/campaigns/detail?id=${c.id}`} className="block">
                    <div className="rounded-[10px] border border-hairline bg-surface p-3 hover:border-black/12 transition-colors">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[13px] font-medium text-ink truncate">{c.name}</span>
                        <Badge status={budgetStatus} label={budgetStatus} />
                      </div>
                      <div className="w-full bg-hairline rounded-full h-1">
                        <div
                          className={['h-1 rounded-full', budgetStatus === 'exceeded' ? 'bg-error' : budgetStatus === 'warning' ? 'bg-warning' : 'bg-primary'].join(' ')}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex justify-between mt-1 text-[10px] text-muted">
                        <span>{c.tokensUsed.toLocaleString()} used</span>
                        <span>{Math.round(pct)}%</span>
                      </div>
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </Card>

        {/* ── Row 5: Pending review ── */}
        {pendingReview.length > 0 && (
          <Card raised>
            <SectionHeader title="Pending Review" href="/content" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {pendingReview.slice(0, 6).map((item) => (
                <Link
                  key={item.id}
                  href="/content"
                  className="flex items-center justify-between p-2.5 rounded-[8px] border border-hairline hover:border-black/12 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-ink truncate">{item.title}</div>
                    <div className="text-[11px] text-muted capitalize">{item.channel} · {item.type}</div>
                  </div>
                  <Badge status="review" />
                </Link>
              ))}
            </div>
          </Card>
        )}

      </div>
    </>
  )
}
