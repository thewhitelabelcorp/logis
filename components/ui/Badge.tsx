import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import type { ContentStatus, CampaignStatus, TaskStatus, Role } from '@/lib/types'

/* ── Generic shadcn-style Badge (variant-based) ────────────────────────────── */

const badgeVariants = cva(
  'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide transition-colors',
  {
    variants: {
      variant: {
        default:     'border-white/10 bg-white/5 text-steel',
        secondary:   'border-white/20 bg-white/10 text-ink',
        success:     'border-green-500/20 bg-green-500/15 text-green-300',
        warning:     'border-yellow-500/20 bg-yellow-500/15 text-yellow-300',
        destructive: 'border-red-500/20 bg-red-500/15 text-red-300',
        info:        'border-blue-500/20 bg-blue-500/15 text-blue-300',
        outline:     'border-hairline bg-transparent text-steel',
      },
    },
    defaultVariants: { variant: 'default' },
  },
)

export interface BadgeVariantProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function BadgeVariant({ className, variant, ...props }: BadgeVariantProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />
}

/* ── Domain-specific status Badge (backward-compatible) ────────────────────── */

type Status = ContentStatus | CampaignStatus | TaskStatus | Role | 'ok' | 'warning' | 'exceeded' | 'unlimited'

const colorMap: Record<string, string> = {
  draft:       'bg-white/5 text-steel border border-white/10',
  review:      'bg-blue-500/15 text-blue-300 border border-blue-500/20',
  approved:    'bg-green-500/15 text-green-300 border border-green-500/20',
  published:   'bg-white/10 text-ink border border-white/20',
  archived:    'bg-white/5 text-muted border border-white/10',
  active:      'bg-green-500/15 text-green-300 border border-green-500/20',
  paused:      'bg-yellow-500/15 text-yellow-300 border border-yellow-500/20',
  complete:    'bg-white/5 text-steel border border-white/10',
  ok:          'bg-green-500/15 text-green-300 border border-green-500/20',
  warning:     'bg-yellow-500/15 text-yellow-300 border border-yellow-500/20',
  exceeded:    'bg-red-500/15 text-red-300 border border-red-500/20',
  unlimited:   'bg-white/5 text-steel border border-white/10',
  owner:       'bg-white/10 text-ink border border-white/20',
  manager:     'bg-blue-500/15 text-blue-300 border border-blue-500/20',
  contributor: 'bg-white/5 text-steel border border-white/10',
  viewer:      'bg-white/5 text-muted border border-white/10',
  todo:        'bg-white/5 text-steel border border-white/10',
  in_progress: 'bg-blue-500/15 text-blue-300 border border-blue-500/20',
  done:        'bg-green-500/15 text-green-300 border border-green-500/20',
}

interface BadgeProps {
  status: Status
  label?: string
  className?: string
}

export function Badge({ status, label, className = '' }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wide',
        colorMap[status] ?? 'bg-white/5 text-steel border border-white/10',
        className,
      )}
    >
      {label ?? status}
    </span>
  )
}

export { badgeVariants }
