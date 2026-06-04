'use client'

import * as React from 'react'
import { Label } from './label'
import { cn } from '@/lib/utils'

/* ── Shared styles ─────────────────────────────────────────────────────────── */

const fieldBase =
  'w-full rounded-[8px] border border-hairline bg-surface-raised px-3 py-2 text-[13px] text-ink placeholder:text-muted outline-none transition-colors focus:border-black/30 focus:ring-1 focus:ring-black/10 disabled:opacity-40 disabled:cursor-not-allowed'

/* ── Input ─────────────────────────────────────────────────────────────────── */

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, className, ...props }, ref) => (
    <div className="flex flex-col gap-1">
      {label && <Label>{label}</Label>}
      <input
        ref={ref}
        className={cn(fieldBase, error && 'border-error', className)}
        {...props}
      />
      {error && <p className="text-[11px] text-error">{error}</p>}
    </div>
  ),
)
Input.displayName = 'Input'

/* ── Textarea ──────────────────────────────────────────────────────────────── */

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  error?: string
}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, className, ...props }, ref) => (
    <div className="flex flex-col gap-1">
      {label && <Label>{label}</Label>}
      <textarea
        ref={ref}
        className={cn(fieldBase, 'resize-none min-h-[80px]', error && 'border-error', className)}
        {...props}
      />
      {error && <p className="text-[11px] text-error">{error}</p>}
    </div>
  ),
)
Textarea.displayName = 'Textarea'

export { Input, Textarea }
