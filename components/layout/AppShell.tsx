'use client'

import { Sidebar } from './Sidebar'
import { LoadingScreen } from './LoadingScreen'
import { AssistantBar } from './AssistantBar'

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <LoadingScreen />
      <div className="flex h-full">
        <Sidebar />
        <main className="flex-1 flex flex-col min-h-0 overflow-hidden bg-canvas">
          <AssistantBar />
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {children}
          </div>
        </main>
      </div>
    </>
  )
}
