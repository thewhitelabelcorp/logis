'use client'

import { useEffect, useState, useCallback } from 'react'
import { Topbar } from '@/components/layout/Topbar'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input, Textarea } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { GanttChart } from '@/components/GanttChart'
import { getTasks, saveTask, updateTask, deleteTask, getMembers, getCampaigns, getUser } from '@/lib/store'
import type { Task, TaskStatus, TaskPriority, Member, Campaign } from '@/lib/types'

type ViewMode = 'kanban' | 'gantt'

const COLUMNS: { status: TaskStatus; label: string }[] = [
  { status: 'todo', label: 'To Do' },
  { status: 'in_progress', label: 'In Progress' },
  { status: 'review', label: 'Review' },
  { status: 'done', label: 'Done' },
]

const PRIORITY_COLORS: Record<TaskPriority, string> = {
  low: 'text-steel bg-surface border-hairline',
  medium: 'text-info bg-blue-50 border-blue-200',
  high: 'text-warning bg-yellow-50 border-yellow-200',
  urgent: 'text-error bg-red-50 border-red-200',
}

const PRIORITY_DOT: Record<TaskPriority, string> = {
  low: 'bg-muted',
  medium: 'bg-info',
  high: 'bg-warning',
  urgent: 'bg-error',
}

function initials(name: string) {
  return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
}

function TaskCard({
  task,
  members,
  onSelect,
  onStatusChange,
  canEdit,
  isDragging,
  onDragStart,
  onDragEnd,
}: {
  task: Task
  members: Member[]
  onSelect: (t: Task) => void
  onStatusChange: (id: string, s: TaskStatus) => void
  canEdit: boolean
  isDragging: boolean
  onDragStart: (e: React.DragEvent) => void
  onDragEnd: () => void
}) {
  const assignee = members.find((m) => m.id === task.assigneeId)

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className={['bg-canvas rounded-[10px] border border-hairline p-3 cursor-grab active:cursor-grabbing hover:border-primary/30 transition-colors shadow-sm', isDragging ? 'opacity-40 shadow-none' : ''].join(' ')}
      onClick={() => onSelect(task)}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <span className="text-[13px] font-medium text-ink leading-snug">{task.title}</span>
        <span className={['shrink-0 text-[10px] px-1.5 py-0.5 rounded border font-medium uppercase', PRIORITY_COLORS[task.priority]].join(' ')}>
          {task.priority}
        </span>
      </div>
      {task.description && (
        <p className="text-[11px] text-steel mb-2 line-clamp-2">{task.description}</p>
      )}
      <div className="flex items-center justify-between mt-2">
        <div className="flex items-center gap-1.5">
          {assignee && (
            <div className="w-5 h-5 rounded-full bg-primary/20 flex items-center justify-center text-[9px] font-bold text-primary">
              {initials(assignee.name)}
            </div>
          )}
          {assignee && <span className="text-[11px] text-steel">{assignee.name.split(' ')[0]}</span>}
          {!assignee && <span className="text-[11px] text-muted">Unassigned</span>}
        </div>
        {task.dueDate && (
          <span className={['text-[10px] font-medium', new Date(task.dueDate) < new Date() ? 'text-error' : 'text-muted'].join(' ')}>
            {new Date(task.dueDate).toLocaleDateString('en', { month: 'short', day: 'numeric' })}
          </span>
        )}
      </div>
      {canEdit && (
        <div className="flex gap-1 mt-2 pt-2 border-t border-hairline">
          {COLUMNS.filter((c) => c.status !== task.status).map((c) => (
            <button
              key={c.status}
              onClick={(e) => { e.stopPropagation(); onStatusChange(task.id, c.status) }}
              className="text-[10px] px-2 py-0.5 rounded bg-surface border border-hairline text-steel hover:border-primary/40 hover:text-primary transition-colors"
            >
              → {c.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function TaskDetailModal({
  task,
  members,
  campaigns,
  onClose,
  onUpdate,
  canEdit,
}: {
  task: Task
  members: Member[]
  campaigns: Campaign[]
  onClose: () => void
  onUpdate: () => void
  canEdit: boolean
}) {
  const assignee = members.find((m) => m.id === task.assigneeId)
  const campaign = campaigns.find((c) => c.id === task.campaignId)

  function handleDelete() {
    if (!confirm('Delete this task?')) return
    deleteTask(task.id)
    onUpdate()
    onClose()
  }

  function changeStatus(s: TaskStatus) {
    updateTask(task.id, { status: s })
    onUpdate()
    onClose()
  }

  return (
    <Modal open title={task.title} onClose={onClose} size="md">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className={['text-[11px] px-2 py-0.5 rounded border font-medium uppercase', PRIORITY_COLORS[task.priority]].join(' ')}>
            {task.priority}
          </span>
          <Badge status={task.status} label={task.status.replace('_', ' ')} />
          {campaign && (
            <span className="text-[11px] px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
              {campaign.name}
            </span>
          )}
        </div>

        {task.description && (
          <p className="text-[13px] text-charcoal leading-relaxed">{task.description}</p>
        )}

        <div className="grid grid-cols-2 gap-3 text-[12px]">
          <div>
            <div className="text-[10px] uppercase tracking-wide text-muted mb-1">Assignee</div>
            {assignee ? (
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-[10px] font-bold text-primary">
                  {initials(assignee.name)}
                </div>
                <div>
                  <div className="text-ink font-medium">{assignee.name}</div>
                  <div className="text-muted text-[10px] capitalize">{assignee.role}</div>
                </div>
              </div>
            ) : (
              <span className="text-muted">Unassigned</span>
            )}
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wide text-muted mb-1">Due Date</div>
            <span className={task.dueDate && new Date(task.dueDate) < new Date() ? 'text-error font-medium' : 'text-ink'}>
              {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : '—'}
            </span>
          </div>
        </div>

        {canEdit && (
          <div className="space-y-3 pt-2 border-t border-hairline">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] uppercase tracking-wide text-steel">Move to</label>
              <div className="flex flex-wrap gap-2">
                {COLUMNS.filter((c) => c.status !== task.status).map((c) => (
                  <Button key={c.status} size="sm" variant="secondary" onClick={() => changeStatus(c.status)}>
                    {c.label}
                  </Button>
                ))}
              </div>
            </div>
            <Button size="sm" variant="destructive" onClick={handleDelete}>Delete Task</Button>
          </div>
        )}
      </div>
    </Modal>
  )
}

function NewTaskModal({
  open,
  onClose,
  onCreated,
  members,
  campaigns,
}: {
  open: boolean
  onClose: () => void
  onCreated: () => void
  members: Member[]
  campaigns: Campaign[]
}) {
  const user = getUser()
  const [form, setForm] = useState({
    title: '',
    description: '',
    status: 'todo' as TaskStatus,
    priority: 'medium' as TaskPriority,
    assigneeId: '',
    campaignId: '',
    startDate: '',
    dueDate: '',
  })

  function submit() {
    if (!form.title.trim() || !form.assigneeId) return
    saveTask({
      title: form.title,
      description: form.description,
      status: form.status,
      priority: form.priority,
      assigneeId: form.assigneeId,
      campaignId: form.campaignId || undefined,
      startDate: form.startDate || undefined,
      dueDate: form.dueDate || undefined,
      createdBy: user.id,
    })
    onCreated()
    onClose()
    setForm({ title: '', description: '', status: 'todo', priority: 'medium', assigneeId: '', campaignId: '', startDate: '', dueDate: '' })
  }

  return (
    <Modal open={open} onClose={onClose} title="New Task">
      <div className="space-y-4">
        <Input
          label="Title"
          placeholder="Write Q3 campaign brief"
          value={form.title}
          onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
        />
        <Textarea
          label="Description"
          placeholder="Details about this task..."
          value={form.description}
          onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          className="min-h-[72px]"
        />
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-medium uppercase tracking-wide text-steel">Assign to</label>
            <select
              value={form.assigneeId}
              onChange={(e) => setForm((f) => ({ ...f, assigneeId: e.target.value }))}
              className="w-full rounded-[8px] border border-hairline bg-canvas px-3 py-2 text-[13px] text-ink outline-none focus:border-primary"
            >
              <option value="">Select member</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>{m.name} ({m.role})</option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-medium uppercase tracking-wide text-steel">Priority</label>
            <select
              value={form.priority}
              onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value as TaskPriority }))}
              className="w-full rounded-[8px] border border-hairline bg-canvas px-3 py-2 text-[13px] text-ink outline-none focus:border-primary capitalize"
            >
              {(['low', 'medium', 'high', 'urgent'] as TaskPriority[]).map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Start Date"
            type="date"
            value={form.startDate}
            onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
          />
          <Input
            label="Due Date"
            type="date"
            value={form.dueDate}
            onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium uppercase tracking-wide text-steel">Campaign (optional)</label>
          <select
            value={form.campaignId}
            onChange={(e) => setForm((f) => ({ ...f, campaignId: e.target.value }))}
            className="w-full rounded-[8px] border border-hairline bg-canvas px-3 py-2 text-[13px] text-ink outline-none focus:border-primary"
          >
            <option value="">None</option>
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={!form.title.trim() || !form.assigneeId}>Create Task</Button>
        </div>
      </div>
    </Modal>
  )
}

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [members, setMembers] = useState<Member[]>([])
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [showNew, setShowNew] = useState(false)
  const [selected, setSelected] = useState<Task | null>(null)
  const [filterAssignee, setFilterAssignee] = useState('')
  const [view, setView] = useState<ViewMode>('kanban')
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dragOverCol, setDragOverCol] = useState<TaskStatus | null>(null)
  const user = getUser()
  const canEdit = user.role === 'owner' || user.role === 'manager'

  const refresh = useCallback(() => {
    setTasks(getTasks())
    setMembers(getMembers())
    setCampaigns(getCampaigns())
  }, [])

  useEffect(() => { refresh() }, [refresh])

  function handleStatusChange(id: string, status: TaskStatus) {
    updateTask(id, { status })
    refresh()
  }

  function handleDragStart(e: React.DragEvent, id: string) {
    e.dataTransfer.setData('taskId', id)
    e.dataTransfer.effectAllowed = 'move'
    setDraggingId(id)
  }
  function handleDragEnd() { setDraggingId(null); setDragOverCol(null) }
  function handleDragOver(e: React.DragEvent, status: TaskStatus) { e.preventDefault(); setDragOverCol(status) }
  function handleDragLeave(e: React.DragEvent, colEl: HTMLDivElement | null) {
    if (colEl && !colEl.contains(e.relatedTarget as Node)) setDragOverCol(null)
  }
  function handleDrop(e: React.DragEvent, status: TaskStatus) {
    e.preventDefault()
    const id = e.dataTransfer.getData('taskId')
    if (id) { updateTask(id, { status }); refresh() }
    setDraggingId(null); setDragOverCol(null)
  }

  const filtered = filterAssignee ? tasks.filter((t) => t.assigneeId === filterAssignee) : tasks

  const counts = COLUMNS.reduce<Record<TaskStatus, number>>((acc, col) => {
    acc[col.status] = filtered.filter((t) => t.status === col.status).length
    return acc
  }, {} as Record<TaskStatus, number>)

  return (
    <>
      <Topbar
        title="Tasks"
        action={
          <div className="flex items-center gap-2">
            {/* View toggle */}
            <div className="flex rounded-[8px] border border-hairline overflow-hidden">
              {(['kanban', 'gantt'] as ViewMode[]).map((v) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  className={[
                    'px-3 py-1.5 text-[12px] font-medium capitalize transition-colors',
                    view === v ? 'bg-white text-black' : 'bg-surface text-steel hover:text-ink',
                  ].join(' ')}
                >
                  {v === 'kanban' ? (
                    <span className="flex items-center gap-1.5">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <rect x="3" y="3" width="5" height="18" rx="1"/><rect x="10" y="3" width="5" height="12" rx="1"/><rect x="17" y="3" width="4" height="16" rx="1"/>
                      </svg>
                      Kanban
                    </span>
                  ) : (
                    <span className="flex items-center gap-1.5">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="16" y2="12"/><line x1="3" y1="18" x2="19" y2="18"/>
                      </svg>
                      Gantt
                    </span>
                  )}
                </button>
              ))}
            </div>
            {canEdit && <Button onClick={() => setShowNew(true)}>+ New Task</Button>}
          </div>
        }
      />
      <div className="flex-1 overflow-hidden flex flex-col">
        <div className="px-6 py-3 border-b border-hairline flex items-center gap-3">
          <span className="text-[11px] uppercase tracking-wide text-steel font-medium">Filter by:</span>
          <select
            value={filterAssignee}
            onChange={(e) => setFilterAssignee(e.target.value)}
            className="rounded-[8px] border border-hairline bg-surface px-3 py-1.5 text-[12px] text-ink outline-none focus:border-primary"
          >
            <option value="">All members</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
          <span className="text-[12px] text-muted ml-2">{filtered.length} task{filtered.length !== 1 ? 's' : ''}</span>
        </div>

        {view === 'gantt' ? (
          <GanttChart tasks={filtered} members={members} filterAssignee={filterAssignee} />
        ) : (
          <div className="flex-1 overflow-x-auto p-6">
            <div className="flex gap-4 h-full min-w-max">
              {COLUMNS.map((col) => {
                const colTasks = filtered.filter((t) => t.status === col.status)
                return (
                  <div key={col.status} className="w-[280px] shrink-0 flex flex-col">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <span className={['w-2 h-2 rounded-full', PRIORITY_DOT[col.status === 'todo' ? 'low' : col.status === 'in_progress' ? 'medium' : col.status === 'review' ? 'high' : 'low']].join(' ')} />
                        <h3 className="text-[12px] font-semibold text-ink uppercase tracking-wide">{col.label}</h3>
                      </div>
                      <span className="text-[11px] font-bold text-muted bg-surface rounded-full w-5 h-5 flex items-center justify-center">
                        {counts[col.status]}
                      </span>
                    </div>
                    <div
                      className={['flex-1 overflow-y-auto space-y-2 pr-1', dragOverCol === col.status ? 'ring-2 ring-primary/30 bg-primary/5 rounded-[10px]' : ''].join(' ')}
                      onDragOver={(e) => handleDragOver(e, col.status)}
                      onDragLeave={(e) => { if (!(e.currentTarget as HTMLDivElement).contains(e.relatedTarget as Node)) setDragOverCol(null) }}
                      onDrop={(e) => handleDrop(e, col.status)}
                    >
                      {colTasks.length === 0 && (
                        <div className={`text-[12px] text-center py-8 border-2 border-dashed rounded-[10px] transition-colors ${dragOverCol === col.status ? 'border-primary/50 bg-primary/5 text-primary' : 'border-hairline text-muted'}`}>
                          {dragOverCol === col.status ? 'Drop here' : 'No tasks'}
                        </div>
                      )}
                      {colTasks.map((task) => (
                        <TaskCard
                          key={task.id}
                          task={task}
                          members={members}
                          onSelect={setSelected}
                          onStatusChange={handleStatusChange}
                          canEdit={canEdit}
                          isDragging={draggingId === task.id}
                          onDragStart={(e) => handleDragStart(e, task.id)}
                          onDragEnd={handleDragEnd}
                        />
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>

      <NewTaskModal
        open={showNew}
        onClose={() => setShowNew(false)}
        onCreated={refresh}
        members={members}
        campaigns={campaigns}
      />

      {selected && (
        <TaskDetailModal
          task={selected}
          members={members}
          campaigns={campaigns}
          onClose={() => { setSelected(null); refresh() }}
          onUpdate={refresh}
          canEdit={canEdit}
        />
      )}
    </>
  )
}
