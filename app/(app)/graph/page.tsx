'use client'

import dynamic from 'next/dynamic'
import { mockGraphData } from '@/lib/graph-data'
import { Topbar } from '@/components/layout/Topbar'

const GraphView = dynamic(() => import('@/components/GraphView'), { ssr: false })

export default function GraphPage() {
  return (
    <>
      <Topbar title="Knowledge Graph" />
      <div className="flex-1 overflow-hidden">
        <GraphView data={mockGraphData} />
      </div>
    </>
  )
}
