'use client'

import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[8px] font-medium transition-colors cursor-pointer select-none disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20',
  {
    variants: {
      variant: {
        default:     'bg-primary text-canvas hover:bg-primary-hover active:bg-primary-pressed',
        primary:     'bg-primary text-canvas hover:bg-primary-hover active:bg-primary-pressed',
        secondary:   'bg-surface-raised border border-hairline text-ink hover:bg-white/10',
        ghost:       'text-steel hover:bg-white/5 hover:text-ink',
        destructive: 'bg-error/15 text-error border border-error/20 hover:bg-error/25',
        outline:     'border border-hairline text-ink hover:bg-white/5',
        link:        'text-info underline-offset-4 hover:underline h-auto px-0',
      },
      size: {
        default: 'h-9 px-4 text-[13px] gap-2',
        md:      'h-9 px-4 text-[13px] gap-2',
        sm:      'h-7 px-3 text-[12px] gap-1.5',
        lg:      'h-11 px-5 text-[14px] gap-2',
        icon:    'h-9 w-9 text-[13px]',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
  loading?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading, disabled, children, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button'
    return (
      <Comp
        ref={ref}
        disabled={disabled || loading}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      >
        {loading && (
          <svg className="animate-spin w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
          </svg>
        )}
        {children}
      </Comp>
    )
  },
)
Button.displayName = 'Button'

export { Button, buttonVariants }
