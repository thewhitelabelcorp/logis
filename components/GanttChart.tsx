'use client'

import { useMemo, useRef, useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import * as d3 from 'd3'
import type { Task, Member } from '@/lib/types'

const PRIORITY_BAR: Record<string, string> = {
  low:    'bg-white/25',
  medium: 'bg-white/50',
  high:   'bg-yellow-400/80',
  urgent: 'bg-red-400/90',
}

const PRIORITY_BORDER: Record<string, string> = {
  low:    'border-white/20',
  medium: 'border-white/40',
  high:   'border-yellow-400/60',
  urgent: 'border-red-400/60',
}

const STATUS_OPACITY: Record<string, string> = {
  todo:        'opacity-60',
  in_progress: 'opacity-100',
  review:      'opacity-80',
  done:        'opacity-35',
}

const ROW_H = 48
const LEFT_W = 220
const DAY_W = 22
const HEADER_H = 56

function memberInitials(name: string) {
  return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date)
  d.setDate(d.getDate() + days)
  return d
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

interface GanttChartProps {
  tasks: Task[]
  members: Member[]
  filterAssignee?: string
}

export function GanttChart({ tasks, members, filterAssignee }: GanttChartProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [todayX, setTodayX] = useState(0)
  const today = startOfDay(new Date())

  const filtered = filterAssignee ? tasks.filter((t) => t.assigneeId === filterAssignee) : tasks

  // Derive date domain from task dates, fallback to ±6 weeks from today
  const domain = useMemo(() => {
    const dates: Date[] = [addDays(today, -14), addDays(today, 60)]
    filtered.forEach((t) => {
      if (t.startDate) dates.push(startOfDay(new Date(t.startDate)))
      if (t.dueDate)   dates.push(startOfDay(new Date(t.dueDate)))
      if (!t.startDate && !t.dueDate) dates.push(startOfDay(new Date(t.createdAt)))
    })
    const min = addDays(d3.min(dates)!, -7)
    const max = addDays(d3.max(dates)!, 14)
    return [min, max] as [Date, Date]
  }, [filtered, today])

  const totalDays = Math.ceil((domain[1].getTime() - domain[0].getTime()) / 86400000)
  const totalW = totalDays * DAY_W

  const xScale = useMemo(
    () => d3.scaleTime().domain(domain).range([0, totalW]),
    [domain, totalW],
  )

  // Month headers
  const months = useMemo(() => {
    const ticks = d3.timeMonth.range(d3.timeMonth.floor(domain[0]), domain[1])
    return ticks.map((m) => ({
      date: m,
      x: Math.max(0, xScale(m)),
      label: d3.timeFormat('%B %Y')(m),
    }))
  }, [xScale, domain])

  // Week ticks for grid
  const weeks = useMemo(() => {
    return d3.timeWeek.range(domain[0], domain[1]).map((w) => ({
      date: w,
      x: xScale(w),
      label: d3.timeFormat('%-d')(w),
    }))
  }, [xScale, domain])

  // Today line position
  useEffect(() => {
    setTodayX(xScale(today))
  }, [xScale, today])

  // Auto-scroll to today on mount
  useEffect(() => {
    if (scrollRef.current) {
      const offset = xScale(today) - 200
      scrollRef.current.scrollLeft = Math.max(0, offset)
    }
  }, [xScale, today])

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left frozen column */}
        <div className="shrink-0 border-r border-hairline flex flex-col" style={{ width: LEFT_W }}>
          {/* Header spacer */}
          <div
            className="shrink-0 border-b border-hairline flex items-end px-4 pb-2"
            style={{ height: HEADER_H }}
          >
            <span className="text-[10px] uppercase tracking-widest text-muted font-medium">Task</span>
          </div>
          {/* Task labels */}
          <div className="flex-1 overflow-y-auto overflow-x-hidden">
            {filtered.length === 0 ? (
              <div className="flex items-center justify-center h-32 text-[12px] text-muted">
                No tasks
              </div>
            ) : (
              filtered.map((task) => {
                const assignee = members.find((m) => m.id === task.assigneeId)
                return (
                  <div
                    key={task.id}
                    className="flex items-center gap-2.5 px-3 border-b border-hairline"
                    style={{ height: ROW_H }}
                  >
                    <div
                      className={[
                        'w-1.5 h-1.5 rounded-full shrink-0',
                        task.priority === 'urgent' ? 'bg-red-400' :
                        task.priority === 'high'   ? 'bg-yellow-400' :
                        task.priority === 'medium' ? 'bg-white/50' : 'bg-white/20',
                      ].join(' ')}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-[12px] font-medium text-ink truncate">{task.title}</div>
                      {assignee && (
                        <div className="text-[10px] text-muted truncate">{assignee.name.split(' ')[0]}</div>
                      )}
                    </div>
                    {assignee && (
                      <div className="w-5 h-5 rounded-full bg-white/10 flex items-center justify-center text-[8px] font-bold text-ink shrink-0">
                        {memberInitials(assignee.name)}
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>
        </div>

        {/* Scrollable timeline */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-x-auto overflow-y-hidden flex flex-col"
          style={{ scrollbarWidth: 'thin' }}
        >
          <div style={{ width: totalW, minWidth: '100%' }} className="flex flex-col flex-1">
            {/* Date header */}
            <div
              className="shrink-0 border-b border-hairline relative bg-surface"
              style={{ height: HEADER_H }}
            >
              {/* Month labels */}
              {months.map((m) => (
                <div
                  key={m.date.toISOString()}
                  className="absolute top-2 text-[10px] font-semibold text-steel uppercase tracking-wide whitespace-nowrap"
                  style={{ left: m.x + 6 }}
                >
                  {m.label}
                </div>
              ))}
              {/* Week day numbers */}
              <div className="absolute bottom-0 left-0 right-0 flex" style={{ height: 24 }}>
                {weeks.map((w) => (
                  <div
                    key={w.date.toISOString()}
                    className="absolute bottom-1 text-[9px] text-muted"
                    style={{ left: w.x + 3 }}
                  >
                    {w.label}
                  </div>
                ))}
              </div>
              {/* Today marker header */}
              {todayX > 0 && (
                <div
                  className="absolute bottom-0 w-px bg-white/60"
                  style={{ left: todayX, height: HEADER_H }}
                />
              )}
            </div>

            {/* Grid + bars */}
            <div className="flex-1 relative overflow-y-auto">
              {/* Background grid (week lines) */}
              {weeks.map((w) => (
                <div
                  key={w.date.toISOString()}
                  className="absolute top-0 bottom-0 w-px bg-hairline"
                  style={{ left: w.x }}
                />
              ))}

              {/* Today line */}
              {todayX > 0 && (
                <div
                  className="absolute top-0 bottom-0 w-px bg-white/30 z-10"
                  style={{ left: todayX }}
                >
                  <div className="absolute -top-0 -left-[3px] w-1.5 h-1.5 rounded-full bg-white/60" />
                </div>
              )}

              {/* Task rows */}
              {filtered.map((task, idx) => {
                const start = task.startDate
                  ? startOfDay(new Date(task.startDate))
                  : startOfDay(new Date(task.createdAt))
                const end = task.dueDate
                  ? startOfDay(new Date(task.dueDate))
                  : addDays(start, 3)

                const x = xScale(start)
                const w = Math.max(DAY_W, xScale(end) - x)

                return (
                  <div
                    key={task.id}
                    className="absolute flex items-center border-b border-hairline"
                    style={{ top: idx * ROW_H, left: 0, right: 0, height: ROW_H }}
                  >
                    <motion.div
                      className={[
                        'absolute h-6 rounded-[6px] border flex items-center px-2',
                        PRIORITY_BAR[task.priority],
                        PRIORITY_BORDER[task.priority],
                        STATUS_OPACITY[task.status],
                      ].join(' ')}
                      style={{ left: x, width: w }}
                      initial={{ scaleX: 0, originX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.35, delay: idx * 0.03, ease: [0.25, 0.46, 0.45, 0.94] }}
                      title={`${task.title} · ${task.priority} · ${task.status}`}
                    >
                      {w > 60 && (
                        <span className="text-[10px] font-medium text-black/80 truncate leading-none">
                          {task.title}
                        </span>
                      )}
                    </motion.div>
                  </div>
                )
              })}

              {/* Empty state */}
              {filtered.length === 0 && (
                <div className="flex items-center justify-center h-32 text-[12px] text-muted">
                  No tasks to display
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="shrink-0 border-t border-hairline px-4 py-2 flex items-center gap-6">
        <span className="text-[10px] uppercase tracking-wide text-muted font-medium">Priority</span>
        {[
          { label: 'Low',    cls: 'bg-white/25' },
          { label: 'Medium', cls: 'bg-white/50' },
          { label: 'High',   cls: 'bg-yellow-400/80' },
          { label: 'Urgent', cls: 'bg-red-400/90' },
        ].map((p) => (
          <div key={p.label} className="flex items-center gap-1.5">
            <div className={['w-3 h-3 rounded-[3px]', p.cls].join(' ')} />
            <span className="text-[11px] text-steel">{p.label}</span>
          </div>
        ))}
        <div className="flex items-center gap-1.5 ml-4">
          <div className="w-px h-3 bg-white/60" />
          <span className="text-[11px] text-steel">Today</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-muted">Faded = Done</span>
        </div>
      </div>
    </div>
  )
}
