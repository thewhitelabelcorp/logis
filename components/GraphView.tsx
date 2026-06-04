'use client'

import { useEffect, useRef, useState } from 'react'
import * as d3 from 'd3'
import { type GraphData, type GraphNode, GROUP_COLORS, GROUP_LABELS, getGroupColor } from '@/lib/graph-data'

interface SimNode extends GraphNode, d3.SimulationNodeDatum {}

type BoundLink = {
  source: SimNode
  target: SimNode
}

interface Settings {
  nodeSize: number
  linkDistance: number
  repulsion: number
  showLabels: boolean
  visibleGroups: Set<string>
}

export default function GraphView({ data }: { data: GraphData }) {
  const svgRef = useRef<SVGSVGElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const zoomRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null)
  const simRef = useRef<d3.Simulation<SimNode, d3.SimulationLinkDatum<SimNode>> | null>(null)
  const posRef = useRef<Map<string, { x: number; y: number }>>(new Map())

  const allGroups = [...new Set(data.nodes.map(n => n.group))]

  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [settings, setSettings] = useState<Settings>({
    nodeSize: 1,
    linkDistance: 90,
    repulsion: -320,
    showLabels: true,
    visibleGroups: new Set(allGroups),
  })

  // Build graph
  useEffect(() => {
    if (!svgRef.current || !containerRef.current) return

    simRef.current?.stop()

    const { clientWidth: W, clientHeight: H } = containerRef.current

    const nodes: SimNode[] = data.nodes
      .filter(n => settings.visibleGroups.has(n.group))
      .map(n => {
        const saved = posRef.current.get(n.id)
        return { ...n, x: saved?.x, y: saved?.y }
      })

    const nodeIds = new Set(nodes.map(n => n.id))
    const links = data.links
      .filter(l => nodeIds.has(l.source) && nodeIds.has(l.target))
      .map(l => ({ source: l.source, target: l.target }))

    const svg = d3.select(svgRef.current)
    svg.selectAll('*').remove()

    // Glow filters
    const defs = svg.append('defs')
    const addGlow = (id: string, blur: number) => {
      const f = defs.append('filter').attr('id', id)
        .attr('x', '-60%').attr('y', '-60%').attr('width', '220%').attr('height', '220%')
      f.append('feGaussianBlur').attr('stdDeviation', blur).attr('result', 'blur')
      const m = f.append('feMerge')
      m.append('feMergeNode').attr('in', 'blur')
      m.append('feMergeNode').attr('in', 'SourceGraphic')
    }
    addGlow('glow-hover', 5)
    addGlow('glow-select', 9)

    // Zoom
    const g = svg.append('g')
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.04, 12])
      .on('zoom', e => g.attr('transform', e.transform.toString()))

    zoomRef.current = zoom
    svg.call(zoom)
    svg.call(zoom.transform, d3.zoomIdentity.translate(W / 2, H / 2))

    // Connection counts
    const cc = new Map<string, number>()
    nodes.forEach(n => cc.set(n.id, 0))
    links.forEach(l => {
      cc.set(l.source, (cc.get(l.source) ?? 0) + 1)
      cc.set(l.target, (cc.get(l.target) ?? 0) + 1)
    })
    const nodeR = (d: SimNode) =>
      Math.max(5, Math.min(24, 5 + (cc.get(d.id) ?? 0) * 2.2)) * settings.nodeSize

    // Links
    const linkSel = g.append('g')
      .selectAll<SVGLineElement, (typeof links)[0]>('line')
      .data(links)
      .join('line')
      .attr('stroke', '#252538')
      .attr('stroke-width', 1.5)
      .attr('stroke-opacity', 0.55)

    // Nodes
    const nodeSel = g.append('g')
      .selectAll<SVGGElement, SimNode>('g')
      .data(nodes)
      .join('g')
      .attr('class', 'node')
      .attr('data-label', d => d.label.toLowerCase())
      .style('cursor', 'pointer')

    nodeSel.append('circle')
      .attr('r', d => nodeR(d))
      .attr('fill', d => getGroupColor(d.group))

    if (settings.showLabels) {
      nodeSel.append('text')
        .text(d => d.label)
        .attr('text-anchor', 'middle')
        .attr('dy', d => nodeR(d) + 12)
        .attr('fill', '#6666aa')
        .attr('font-size', '10px')
        .attr('font-family', 'Inter, system-ui, sans-serif')
        .attr('pointer-events', 'none')
        .attr('user-select', 'none')
    }

    const resetHighlight = () => {
      nodeSel.select('circle').attr('opacity', 1).attr('filter', null)
      nodeSel.select('text').attr('fill', '#6666aa').attr('opacity', 1)
      linkSel.attr('stroke', '#252538').attr('stroke-opacity', 0.55).attr('stroke-width', 1.5)
    }

    // Hover + click
    nodeSel
      .on('mouseover', (_, d) => {
        const bound = links as unknown as BoundLink[]
        const neighbors = new Set<string>([d.id])
        bound.forEach(l => {
          if (l.source.id === d.id) neighbors.add(l.target.id)
          if (l.target.id === d.id) neighbors.add(l.source.id)
        })

        nodeSel.each(function(nd) {
          const isNbr = neighbors.has(nd.id)
          d3.select(this).select('circle')
            .attr('opacity', isNbr ? 1 : 0.06)
            .attr('filter', nd.id === d.id ? 'url(#glow-hover)' : null)
          d3.select(this).select('text')
            .attr('fill', nd.id === d.id ? '#ffffff' : isNbr ? '#bbbbdd' : '#222240')
            .attr('opacity', isNbr ? 1 : 0.15)
        })

        const color = getGroupColor(d.group)
        linkSel.each(function(l) {
          const bl = l as unknown as BoundLink
          const active = bl.source.id === d.id || bl.target.id === d.id
          d3.select(this)
            .attr('stroke', active ? color : '#15151f')
            .attr('stroke-opacity', active ? 0.9 : 0.04)
            .attr('stroke-width', active ? 2.5 : 1)
        })
      })
      .on('mouseout', resetHighlight)
      .on('click', (e, d) => {
        e.stopPropagation()
        setSelectedNode(prev => (prev?.id === d.id ? null : d))
        resetHighlight()
        nodeSel.each(function(nd) {
          d3.select(this).select('circle')
            .attr('filter', nd.id === d.id ? 'url(#glow-select)' : null)
        })
      })

    svg.on('click', () => {
      setSelectedNode(null)
      resetHighlight()
    })

    // Drag
    nodeSel.call(
      d3.drag<SVGGElement, SimNode>()
        .on('start', (e, d) => {
          if (!e.active) simRef.current?.alphaTarget(0.3).restart()
          d.fx = d.x; d.fy = d.y
        })
        .on('drag', (e, d) => { d.fx = e.x; d.fy = e.y })
        .on('end', (e, d) => {
          if (!e.active) simRef.current?.alphaTarget(0)
          d.fx = null; d.fy = null
        })
    )

    // Simulation
    const sim = d3.forceSimulation<SimNode>(nodes)
      .force('link', d3.forceLink<SimNode, d3.SimulationLinkDatum<SimNode>>(links)
        .id(d => d.id)
        .distance(settings.linkDistance))
      .force('charge', d3.forceManyBody<SimNode>().strength(settings.repulsion))
      .force('center', d3.forceCenter(0, 0))
      .force('collide', d3.forceCollide<SimNode>().radius(d => nodeR(d) + 4))

    simRef.current = sim

    sim.on('tick', () => {
      linkSel
        .attr('x1', d => (d.source as unknown as SimNode).x ?? 0)
        .attr('y1', d => (d.source as unknown as SimNode).y ?? 0)
        .attr('x2', d => (d.target as unknown as SimNode).x ?? 0)
        .attr('y2', d => (d.target as unknown as SimNode).y ?? 0)
      nodeSel.attr('transform', d => `translate(${d.x ?? 0},${d.y ?? 0})`)
    })

    return () => {
      nodes.forEach(n => {
        if (n.x != null && n.y != null) posRef.current.set(n.id, { x: n.x, y: n.y })
      })
      sim.stop()
    }
  }, [data, settings])

  // Search filter
  useEffect(() => {
    if (!svgRef.current) return
    const svg = d3.select(svgRef.current)
    if (!searchQuery) {
      svg.selectAll<SVGGElement, SimNode>('.node').each(function() {
        d3.select(this).select('circle').attr('opacity', 1)
        d3.select(this).select('text').attr('opacity', 1)
      })
      svg.selectAll('line').attr('stroke-opacity', 0.55)
      return
    }
    const q = searchQuery.toLowerCase()
    svg.selectAll<SVGGElement, SimNode>('.node').each(function() {
      const label = this.getAttribute('data-label') ?? ''
      const match = label.includes(q)
      d3.select(this).select('circle').attr('opacity', match ? 1 : 0.04)
      d3.select(this).select('text').attr('opacity', match ? 1 : 0.04)
    })
    svg.selectAll('line').attr('stroke-opacity', 0.03)
  }, [searchQuery])

  const toggleGroup = (g: string) => {
    setSettings(s => {
      const next = new Set(s.visibleGroups)
      if (next.has(g)) next.delete(g)
      else next.add(g)
      return { ...s, visibleGroups: next }
    })
  }

  const zoomBy = (factor: number) => {
    if (!svgRef.current || !zoomRef.current) return
    d3.select(svgRef.current).transition().duration(220)
      .call(zoomRef.current.scaleBy, factor)
  }

  const resetZoom = () => {
    if (!svgRef.current || !containerRef.current || !zoomRef.current) return
    const { clientWidth: W, clientHeight: H } = containerRef.current
    d3.select(svgRef.current).transition().duration(300)
      .call(zoomRef.current.transform, d3.zoomIdentity.translate(W / 2, H / 2))
  }

  const visibleCount = data.nodes.filter(n => settings.visibleGroups.has(n.group)).length
  const nodeLinks = selectedNode
    ? data.links.filter(l => l.source === selectedNode.id || l.target === selectedNode.id)
    : []

  return (
    <div className="flex h-full w-full bg-[#0d0d18] text-white overflow-hidden">
      {/* Sidebar */}
      <aside
        className={`flex-shrink-0 bg-[#11111c] border-r border-[#1c1c2e] overflow-y-auto transition-all duration-200 ${
          sidebarOpen ? 'w-56' : 'w-0 border-0'
        }`}
      >
        {sidebarOpen && (
          <div className="p-3 space-y-5 min-w-[14rem]">
            {/* Search */}
            <div>
              <input
                type="text"
                placeholder="Search..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full bg-[#0d0d18] border border-[#1c1c2e] rounded px-2.5 py-1.5 text-xs text-white placeholder-[#44445a] focus:outline-none focus:border-[#7c8af7] transition-colors"
              />
            </div>

            {/* Labels */}
            <SideSection title="Labels">
              {allGroups.map(group => (
                <button
                  key={group}
                  onClick={() => toggleGroup(group)}
                  className="flex items-center gap-2 w-full py-0.5"
                >
                  <div
                    className="w-2.5 h-2.5 rounded-full flex-shrink-0 transition-opacity"
                    style={{
                      background: getGroupColor(group),
                      opacity: settings.visibleGroups.has(group) ? 1 : 0.2,
                    }}
                  />
                  <span
                    className={`text-xs transition-colors ${
                      settings.visibleGroups.has(group)
                        ? 'text-[#c0c0d8]'
                        : 'text-[#44445a]'
                    }`}
                  >
                    {GROUP_LABELS[group] ?? group}
                  </span>
                  <span className="ml-auto text-[9px] text-[#33334a]">
                    {data.nodes.filter(n => n.group === group).length}
                  </span>
                </button>
              ))}
            </SideSection>

            {/* Display */}
            <SideSection title="Display">
              <div className="space-y-3">
                <Slider
                  label="Node Size"
                  value={settings.nodeSize}
                  min={0.4} max={2.5} step={0.1}
                  display={settings.nodeSize.toFixed(1)}
                  onChange={v => setSettings(s => ({ ...s, nodeSize: v }))}
                />
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.showLabels}
                    onChange={e => setSettings(s => ({ ...s, showLabels: e.target.checked }))}
                    className="w-3 h-3 accent-[#7c8af7] rounded"
                  />
                  <span className="text-xs text-[#9090b8]">Node Labels</span>
                </label>
              </div>
            </SideSection>

            {/* Forces */}
            <SideSection title="Forces">
              <div className="space-y-3">
                <Slider
                  label="Link Distance"
                  value={settings.linkDistance}
                  min={30} max={300} step={10}
                  display={String(settings.linkDistance)}
                  onChange={v => setSettings(s => ({ ...s, linkDistance: v }))}
                />
                <Slider
                  label="Repulsion"
                  value={-settings.repulsion}
                  min={50} max={900} step={50}
                  display={String(-settings.repulsion)}
                  onChange={v => setSettings(s => ({ ...s, repulsion: -v }))}
                />
              </div>
            </SideSection>

            {/* Legend */}
            <SideSection title="Legend">
              {Object.entries(GROUP_COLORS).map(([group, color]) => (
                <div key={group} className="flex items-center gap-2 py-0.5">
                  <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: color }} />
                  <span className="text-[10px] text-[#6666aa]">{GROUP_LABELS[group] ?? group}</span>
                </div>
              ))}
            </SideSection>
          </div>
        )}
      </aside>

      {/* Graph area */}
      <div className="relative flex-1" ref={containerRef}>
        {/* Topbar */}
        <div className="absolute top-0 left-0 right-0 z-10 h-9 flex items-center px-3 gap-3 bg-[#0d0d18]/90 backdrop-blur-sm border-b border-[#1c1c2e]">
          <button
            onClick={() => setSidebarOpen(o => !o)}
            className="text-[#44445a] hover:text-[#9090b8] transition-colors text-xs"
            title={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
          >
            {sidebarOpen ? '◀' : '▶'}
          </button>
          <span className="text-[11px] font-semibold text-[#9090c8] tracking-wide">Company Brain</span>
          <span className="text-[#252538] text-xs">·</span>
          <span className="text-[10px] text-[#33334a]">
            {visibleCount} nodes · {data.links.length} edges
          </span>
        </div>

        {/* Node detail panel */}
        {selectedNode && (
          <div className="absolute top-11 right-3 z-10 w-56 bg-[#11111c] border border-[#1c1c2e] rounded-lg p-3 shadow-2xl">
            {/* Label badge */}
            <div
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full mb-2 text-[9px] font-semibold uppercase tracking-widest"
              style={{
                background: getGroupColor(selectedNode.group) + '22',
                color: getGroupColor(selectedNode.group),
                border: `1px solid ${getGroupColor(selectedNode.group)}44`,
              }}
            >
              <div className="w-1.5 h-1.5 rounded-full" style={{ background: getGroupColor(selectedNode.group) }} />
              {GROUP_LABELS[selectedNode.group] ?? selectedNode.group}
            </div>

            <div className="text-sm font-semibold text-white leading-tight mb-1">
              {selectedNode.label}
            </div>

            {selectedNode.description && (
              <div className="text-[11px] text-[#55558a] mb-3 leading-relaxed">
                {selectedNode.description}
              </div>
            )}

            <div className="border-t border-[#1c1c2e] pt-2 mt-2">
              <div className="text-[9px] text-[#33334a] uppercase tracking-widest mb-1.5">
                {nodeLinks.length} linked nodes
              </div>
              <div className="space-y-1 max-h-44 overflow-y-auto">
                {nodeLinks.map(l => {
                  const otherId = l.source === selectedNode.id ? l.target : l.source
                  const other = data.nodes.find(n => n.id === otherId)
                  if (!other) return null
                  return (
                    <div key={`${l.source}-${l.target}`} className="flex items-center gap-2">
                      <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: getGroupColor(other.group) }} />
                      <span className="text-[11px] text-[#8888bb] leading-tight truncate">{other.label}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {/* Zoom controls */}
        <div className="absolute bottom-4 right-3 z-10 flex flex-col gap-1">
          {[
            { label: '+', action: () => zoomBy(1.35) },
            { label: '−', action: () => zoomBy(0.74) },
            { label: '⊙', action: resetZoom },
          ].map(({ label, action }) => (
            <button
              key={label}
              onClick={action}
              className="w-7 h-7 bg-[#11111c] border border-[#1c1c2e] rounded text-[#55558a] hover:text-white hover:border-[#7c8af7] transition-colors flex items-center justify-center text-sm leading-none"
            >
              {label}
            </button>
          ))}
        </div>

        {/* Canvas */}
        <svg ref={svgRef} className="w-full h-full" />
      </div>
    </div>
  )
}

function SideSection({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(true)
  return (
    <div>
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-1.5 w-full mb-1.5 text-[#44445a] hover:text-[#7777aa] transition-colors"
      >
        <span className="text-[7px]">{open ? '▼' : '▶'}</span>
        <span className="text-[9px] uppercase tracking-widest font-semibold">{title}</span>
      </button>
      {open && <div className="space-y-1">{children}</div>}
    </div>
  )
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  display: string
  onChange: (v: number) => void
}) {
  return (
    <div>
      <div className="flex justify-between mb-1">
        <span className="text-[10px] text-[#6666aa]">{label}</span>
        <span className="text-[10px] text-[#44445a] tabular-nums">{display}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={e => onChange(Number(e.target.value))}
        className="w-full h-0.5 accent-[#7c8af7] cursor-pointer"
      />
    </div>
  )
}
