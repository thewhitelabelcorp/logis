interface TopbarProps {
  title: string
  action?: React.ReactNode
}

export function Topbar({ title, action }: TopbarProps) {
  return (
    <header className="h-[56px] shrink-0 flex items-center justify-between px-6 border-b border-hairline bg-canvas">
      <h1 className="text-[16px] font-semibold text-ink">{title}</h1>
      {action && <div className="flex items-center gap-2">{action}</div>}
    </header>
  )
}
