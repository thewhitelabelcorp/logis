'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Upload, Search, LayoutGrid, List, Plus, X, Download, Trash2,
  Image as ImgIcon, Film, FileText, Music, File, Type,
  FolderOpen, Folder, Tag, Check, Pencil,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/utils'
import {
  idbPut, idbGet, idbDelete,
  getAssets, saveAssetMeta, updateAssetMeta, deleteAssetMeta,
  getCollections, saveCollection, deleteCollectionById,
  getAssetType, formatBytes, generateThumbnail, getImageDimensions,
} from '@/lib/dam'
import type { Asset, AssetType, AssetCollection } from '@/lib/types'

// ─── Constants ───────────────────────────────────────────────────────────────

const TYPE_FILTERS: { value: AssetType | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'image', label: 'Images' },
  { value: 'video', label: 'Videos' },
  { value: 'document', label: 'Docs' },
  { value: 'audio', label: 'Audio' },
  { value: 'font', label: 'Fonts' },
  { value: 'other', label: 'Other' },
]

const COLLECTION_COLORS = ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ef4444', '#14b8a6']

function typeIcon(t: AssetType, cls = 'w-7 h-7') {
  const icons: Record<AssetType, React.ReactNode> = {
    image:    <ImgIcon className={cls} />,
    video:    <Film className={cls} />,
    document: <FileText className={cls} />,
    audio:    <Music className={cls} />,
    font:     <Type className={cls} />,
    other:    <File className={cls} />,
  }
  return icons[t]
}

const TYPE_COLOR: Record<AssetType, string> = {
  image: 'text-blue-400', video: 'text-purple-400', document: 'text-green-400',
  audio: 'text-yellow-400', font: 'text-pink-400', other: 'text-steel',
}

const TYPE_BG: Record<AssetType, string> = {
  image: 'bg-blue-500/8', video: 'bg-purple-500/8', document: 'bg-green-500/8',
  audio: 'bg-yellow-500/8', font: 'bg-pink-500/8', other: 'bg-white/4',
}

// ─── Tag chip ────────────────────────────────────────────────────────────────

function TagChip({ tag, onRemove }: { tag: string; onRemove?: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/8 border border-hairline text-[11px] text-steel">
      {tag}
      {onRemove && (
        <button onClick={onRemove} className="text-muted hover:text-ink transition-colors">
          <X className="w-2.5 h-2.5" />
        </button>
      )}
    </span>
  )
}

// ─── Tag editor ──────────────────────────────────────────────────────────────

function TagEditor({ tags, onChange }: { tags: string[]; onChange: (t: string[]) => void }) {
  const [input, setInput] = useState('')

  function add() {
    const t = input.trim().toLowerCase().replace(/,/g, '')
    if (t && !tags.includes(t)) onChange([...tags, t])
    setInput('')
  }

  return (
    <div className="flex flex-wrap gap-1.5 p-2 rounded-[8px] border border-hairline bg-surface min-h-[38px] cursor-text"
      onClick={(e) => (e.currentTarget.querySelector('input') as HTMLInputElement)?.focus()}
    >
      {tags.map((t) => <TagChip key={t} tag={t} onRemove={() => onChange(tags.filter((x) => x !== t))} />)}
      <input
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add() } }}
        onBlur={add}
        placeholder={tags.length ? '' : 'Add tags…'}
        className="bg-transparent outline-none text-[12px] text-ink placeholder:text-muted min-w-[70px] flex-1"
      />
    </div>
  )
}

// ─── Asset card (grid) ───────────────────────────────────────────────────────

function AssetCard({ asset, selected, onClick, onDelete }: {
  asset: Asset; selected: boolean; onClick: () => void; onDelete: () => void
}) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.15 }}
      onClick={onClick}
      className={cn(
        'group relative rounded-[12px] border cursor-pointer transition-all overflow-hidden bg-surface-raised',
        selected ? 'border-white/50 ring-1 ring-white/20' : 'border-hairline hover:border-white/25',
      )}
    >
      {/* Thumbnail */}
      <div className={cn('aspect-square flex items-center justify-center overflow-hidden relative', TYPE_BG[asset.type])}>
        {asset.thumbnailDataUrl ? (
          <img src={asset.thumbnailDataUrl} alt={asset.name} className="w-full h-full object-cover" />
        ) : (
          <span className={TYPE_COLOR[asset.type]}>{typeIcon(asset.type)}</span>
        )}
        {selected && (
          <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-white flex items-center justify-center">
            <Check className="w-3 h-3 text-canvas" />
          </div>
        )}
        <button
          onClick={(e) => { e.stopPropagation(); onDelete() }}
          className="absolute bottom-2 right-2 w-6 h-6 rounded-full bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-error/80"
          title="Delete"
        >
          <Trash2 className="w-3 h-3 text-white" />
        </button>
      </div>

      {/* Info */}
      <div className="px-2.5 py-2 border-t border-hairline">
        <div className="text-[12px] font-medium text-ink truncate">{asset.name}</div>
        <div className="text-[10px] text-muted mt-0.5">{formatBytes(asset.size)}</div>
      </div>
    </motion.div>
  )
}

// ─── Asset row (list) ────────────────────────────────────────────────────────

function AssetRow({ asset, selected, onClick, onDelete }: {
  asset: Asset; selected: boolean; onClick: () => void; onDelete: () => void
}) {
  return (
    <div
      onClick={onClick}
      className={cn(
        'group flex items-center gap-3 px-3 py-2 rounded-[8px] cursor-pointer transition-colors',
        selected ? 'bg-white/10' : 'hover:bg-white/5',
      )}
    >
      <div className={cn('w-9 h-9 rounded-[8px] flex items-center justify-center shrink-0 overflow-hidden', TYPE_BG[asset.type])}>
        {asset.thumbnailDataUrl ? (
          <img src={asset.thumbnailDataUrl} alt={asset.name} className="w-full h-full object-cover" />
        ) : (
          <span className={TYPE_COLOR[asset.type]}>{typeIcon(asset.type, 'w-4 h-4')}</span>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-[13px] font-medium text-ink truncate">{asset.name}</div>
        {asset.tags.length > 0 && (
          <div className="flex gap-1 mt-0.5 flex-wrap">
            {asset.tags.slice(0, 3).map((t) => <span key={t} className="text-[10px] text-muted">{t}</span>)}
          </div>
        )}
      </div>
      <span className="text-[11px] text-muted shrink-0 w-16 text-right hidden sm:block capitalize">{asset.type}</span>
      <span className="text-[11px] text-muted shrink-0 w-16 text-right">{formatBytes(asset.size)}</span>
      <span className="text-[11px] text-muted shrink-0 w-24 text-right hidden md:block">
        {new Date(asset.createdAt).toLocaleDateString()}
      </span>
      <button
        onClick={(e) => { e.stopPropagation(); onDelete() }}
        className="opacity-0 group-hover:opacity-100 transition-opacity text-muted hover:text-error shrink-0"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  )
}

// ─── Detail panel ────────────────────────────────────────────────────────────

function DetailPanel({ asset, collections, onClose, onUpdate, onDelete, onDownload }: {
  asset: Asset
  collections: AssetCollection[]
  onClose: () => void
  onUpdate: (patch: Partial<Asset>) => void
  onDelete: () => void
  onDownload: () => void
}) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [editingName, setEditingName] = useState(false)
  const [name, setName] = useState(asset.name)

  useEffect(() => { setName(asset.name) }, [asset.name])

  useEffect(() => {
    let url: string | null = null
    if (asset.type === 'image' || asset.type === 'video' || asset.type === 'audio') {
      idbGet(asset.id).then((blob) => {
        if (blob) { url = URL.createObjectURL(blob); setPreviewUrl(url) }
      })
    } else {
      setPreviewUrl(null)
    }
    return () => { if (url) URL.revokeObjectURL(url) }
  }, [asset.id, asset.type])

  function saveName() {
    const trimmed = name.trim()
    if (trimmed && trimmed !== asset.name) onUpdate({ name: trimmed })
    setEditingName(false)
  }

  return (
    <motion.aside
      initial={{ x: 20, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 20, opacity: 0 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="w-[280px] shrink-0 flex flex-col border-l border-hairline bg-surface overflow-y-auto"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-hairline shrink-0">
        <span className="text-[12px] font-semibold text-ink uppercase tracking-wide">Asset Info</span>
        <button onClick={onClose} className="text-muted hover:text-ink transition-colors p-1">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Preview */}
      <div className={cn('aspect-video flex items-center justify-center shrink-0 border-b border-hairline', TYPE_BG[asset.type])}>
        {asset.type === 'image' && previewUrl ? (
          <img src={previewUrl} alt={asset.name} className="w-full h-full object-contain" />
        ) : asset.type === 'video' && previewUrl ? (
          <video src={previewUrl} controls className="w-full h-full" />
        ) : asset.type === 'audio' && previewUrl ? (
          <div className="flex flex-col items-center gap-3 p-4 w-full">
            <span className={cn('mb-1', TYPE_COLOR[asset.type])}>{typeIcon(asset.type, 'w-10 h-10')}</span>
            <audio src={previewUrl} controls className="w-full" />
          </div>
        ) : (
          <span className={cn(TYPE_COLOR[asset.type])}>{typeIcon(asset.type, 'w-10 h-10')}</span>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 p-4 space-y-5">
        {/* Name */}
        <div>
          <label className="text-[10px] font-medium uppercase tracking-wide text-steel block mb-1.5">Name</label>
          {editingName ? (
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={saveName}
              onKeyDown={(e) => { if (e.key === 'Enter') saveName(); if (e.key === 'Escape') { setName(asset.name); setEditingName(false) } }}
              className="w-full rounded-[6px] border border-white/30 bg-surface-raised px-2 py-1.5 text-[13px] text-ink outline-none"
            />
          ) : (
            <button
              onClick={() => setEditingName(true)}
              className="flex items-start gap-2 group w-full text-left"
            >
              <span className="text-[13px] text-ink font-medium break-all">{asset.name}</span>
              <Pencil className="w-3.5 h-3.5 text-muted opacity-0 group-hover:opacity-100 transition-opacity shrink-0 mt-0.5" />
            </button>
          )}
        </div>

        {/* Tags */}
        <div>
          <label className="text-[10px] font-medium uppercase tracking-wide text-steel block mb-1.5">
            <Tag className="w-3 h-3 inline mr-1" />Tags
          </label>
          <TagEditor tags={asset.tags} onChange={(t) => onUpdate({ tags: t })} />
        </div>

        {/* Collection */}
        <div>
          <label className="text-[10px] font-medium uppercase tracking-wide text-steel block mb-1.5">Collection</label>
          <select
            value={asset.collectionId ?? ''}
            onChange={(e) => onUpdate({ collectionId: e.target.value || undefined })}
            className="w-full rounded-[8px] border border-hairline bg-surface-raised px-2 py-1.5 text-[13px] text-ink outline-none focus:border-white/30"
          >
            <option value="">No collection</option>
            {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>

        {/* Metadata */}
        <div>
          <label className="text-[10px] font-medium uppercase tracking-wide text-steel block mb-2">Metadata</label>
          <div className="space-y-1.5">
            {[
              ['Type', asset.mimeType],
              ['Size', formatBytes(asset.size)],
              ...(asset.width ? [['Dimensions', `${asset.width} × ${asset.height}`]] : []),
              ['Added', new Date(asset.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })],
            ].map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-muted shrink-0">{k}</span>
                <span className="text-[11px] text-steel text-right truncate">{v}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="p-4 border-t border-hairline flex gap-2 shrink-0">
        <Button className="flex-1" size="sm" onClick={onDownload}>
          <Download className="w-3.5 h-3.5" /> Download
        </Button>
        <Button variant="destructive" size="sm" onClick={onDelete}>
          <Trash2 className="w-3.5 h-3.5" />
        </Button>
      </div>
    </motion.aside>
  )
}

// ─── New collection modal (inline) ───────────────────────────────────────────

function NewCollectionForm({ onCreated, onCancel }: {
  onCreated: (c: AssetCollection) => void; onCancel: () => void
}) {
  const [name, setName] = useState('')
  const [color, setColor] = useState(COLLECTION_COLORS[0])

  function submit() {
    if (!name.trim()) return
    const c = saveCollection({ name: name.trim(), color })
    onCreated(c)
  }

  return (
    <div className="p-3 border-t border-hairline bg-surface-raised">
      <input
        autoFocus
        placeholder="Collection name…"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') submit(); if (e.key === 'Escape') onCancel() }}
        className="w-full bg-transparent outline-none text-[13px] text-ink placeholder:text-muted mb-2"
      />
      <div className="flex gap-1.5 mb-2">
        {COLLECTION_COLORS.map((c) => (
          <button
            key={c}
            onClick={() => setColor(c)}
            className="w-4 h-4 rounded-full transition-transform hover:scale-110"
            style={{ background: c, outline: c === color ? '2px solid white' : 'none', outlineOffset: '1px' }}
          />
        ))}
      </div>
      <div className="flex gap-2">
        <Button size="sm" onClick={submit} disabled={!name.trim()}>Create</Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AssetsPage() {
  const [assets, setAssets] = useState<Asset[]>([])
  const [collections, setCollections] = useState<AssetCollection[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<AssetType | 'all'>('all')
  const [colFilter, setColFilter] = useState<string>('all')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [uploading, setUploading] = useState(false)
  const [uploadCount, setUploadCount] = useState(0)
  const [uploadTotal, setUploadTotal] = useState(0)
  const [dragOver, setDragOver] = useState(false)
  const [showNewCol, setShowNewCol] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setAssets(getAssets())
    setCollections(getCollections())
  }, [])

  // ─── Upload ──────────────────────────────────────────────────────────────────

  const processFiles = useCallback(async (files: File[]) => {
    setUploading(true)
    setUploadTotal(files.length)
    setUploadCount(0)

    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      const id = `asset_${Date.now()}_${Math.random().toString(36).slice(2)}`
      const type = getAssetType(file.type || 'application/octet-stream')

      const [thumbnail, dims] = await Promise.all([
        generateThumbnail(file),
        getImageDimensions(file),
      ])

      await idbPut(id, file)

      const asset: Asset = {
        id,
        name: file.name,
        type,
        mimeType: file.type || 'application/octet-stream',
        size: file.size,
        width: dims?.width,
        height: dims?.height,
        tags: [],
        thumbnailDataUrl: thumbnail,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }

      saveAssetMeta(asset)
      setUploadCount(i + 1)
    }

    setAssets(getAssets())
    setUploading(false)
    setUploadCount(0)
    setUploadTotal(0)
  }, [])

  function handleFileInput(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    if (files.length) processFiles(files)
    e.target.value = ''
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragOver(false)
    const files = Array.from(e.dataTransfer.files)
    if (files.length) processFiles(files)
  }

  // ─── Asset actions ───────────────────────────────────────────────────────────

  function handleUpdate(id: string, patch: Partial<Asset>) {
    updateAssetMeta(id, patch)
    setAssets(getAssets())
  }

  async function handleDelete(id: string) {
    await idbDelete(id)
    deleteAssetMeta(id)
    setAssets(getAssets())
    if (selectedId === id) setSelectedId(null)
  }

  async function handleDownload(asset: Asset) {
    const blob = await idbGet(asset.id)
    if (!blob) return
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = asset.name; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  // ─── Derived ─────────────────────────────────────────────────────────────────

  const filtered = assets.filter((a) => {
    const q = search.toLowerCase()
    const matchSearch = !q || a.name.toLowerCase().includes(q) || a.tags.some((t) => t.includes(q))
    const matchType = typeFilter === 'all' || a.type === typeFilter
    const matchCol = colFilter === 'all' || (colFilter === '__none' ? !a.collectionId : a.collectionId === colFilter)
    return matchSearch && matchType && matchCol
  })

  const selected = assets.find((a) => a.id === selectedId) ?? null

  const colCounts = assets.reduce<Record<string, number>>((acc, a) => {
    const key = a.collectionId ?? '__none'
    acc[key] = (acc[key] ?? 0) + 1
    return acc
  }, {})

  // ─── Render ──────────────────────────────────────────────────────────────────

  return (
    <div
      className="flex flex-col h-full relative"
      onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOver(false) }}
      onDrop={handleDrop}
    >
      {/* Drag overlay */}
      <AnimatePresence>
        {dragOver && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-canvas/90 backdrop-blur-sm border-2 border-dashed border-white/30 rounded-[16px] m-2"
          >
            <Upload className="w-10 h-10 text-steel mb-3" />
            <p className="text-[15px] font-medium text-ink">Drop files to upload</p>
            <p className="text-[12px] text-muted mt-1">Images, videos, documents, fonts, and more</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Topbar */}
      <header className="h-[56px] shrink-0 flex items-center justify-between px-6 border-b border-hairline bg-canvas">
        <h1 className="text-[16px] font-semibold text-ink">Assets</h1>
        <div className="flex items-center gap-2">
          {uploading && (
            <span className="text-[12px] text-steel">
              Uploading {uploadCount}/{uploadTotal}…
            </span>
          )}
          <input ref={fileInputRef} type="file" multiple className="hidden" onChange={handleFileInput} />
          <Button onClick={() => fileInputRef.current?.click()} disabled={uploading} size="sm">
            <Upload className="w-3.5 h-3.5" />
            Upload
          </Button>
        </div>
      </header>

      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* ── Collections sidebar ── */}
        <aside className="w-[200px] shrink-0 flex flex-col border-r border-hairline bg-surface overflow-y-auto">
          <div className="px-3 pt-4 pb-2">
            <span className="text-[10px] font-semibold uppercase tracking-widest text-muted px-2">Collections</span>
          </div>

          {/* All assets */}
          <button
            onClick={() => setColFilter('all')}
            className={cn(
              'flex items-center gap-2.5 mx-2 px-2 py-1.5 rounded-[7px] text-[13px] transition-colors text-left',
              colFilter === 'all' ? 'bg-white/10 text-ink' : 'text-steel hover:bg-white/5 hover:text-ink',
            )}
          >
            <FolderOpen className="w-3.5 h-3.5 shrink-0" />
            <span className="flex-1 truncate">All Assets</span>
            <span className="text-[11px] text-muted">{assets.length}</span>
          </button>

          {/* Uncollected */}
          {(colCounts['__none'] ?? 0) > 0 && (
            <button
              onClick={() => setColFilter('__none')}
              className={cn(
                'flex items-center gap-2.5 mx-2 px-2 py-1.5 rounded-[7px] text-[13px] transition-colors text-left',
                colFilter === '__none' ? 'bg-white/10 text-ink' : 'text-steel hover:bg-white/5 hover:text-ink',
              )}
            >
              <Folder className="w-3.5 h-3.5 shrink-0" />
              <span className="flex-1 truncate">Uncollected</span>
              <span className="text-[11px] text-muted">{colCounts['__none']}</span>
            </button>
          )}

          {/* User collections */}
          <div className="mt-1 space-y-0.5">
            {collections.map((c) => (
              <div key={c.id} className="group flex items-center mx-2">
                <button
                  onClick={() => setColFilter(c.id)}
                  className={cn(
                    'flex-1 flex items-center gap-2.5 px-2 py-1.5 rounded-[7px] text-[13px] transition-colors text-left',
                    colFilter === c.id ? 'bg-white/10 text-ink' : 'text-steel hover:bg-white/5 hover:text-ink',
                  )}
                >
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: c.color }} />
                  <span className="flex-1 truncate">{c.name}</span>
                  <span className="text-[11px] text-muted">{colCounts[c.id] ?? 0}</span>
                </button>
                <button
                  onClick={() => { deleteCollectionById(c.id); setCollections(getCollections()); setAssets(getAssets()); if (colFilter === c.id) setColFilter('all') }}
                  className="opacity-0 group-hover:opacity-100 p-1 text-muted hover:text-error transition-all"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex-1" />

          {/* New collection */}
          {showNewCol ? (
            <NewCollectionForm
              onCreated={(c) => { setCollections(getCollections()); setShowNewCol(false); setColFilter(c.id) }}
              onCancel={() => setShowNewCol(false)}
            />
          ) : (
            <button
              onClick={() => setShowNewCol(true)}
              className="flex items-center gap-2 mx-3 mb-3 px-2 py-1.5 rounded-[7px] text-[12px] text-muted hover:text-ink hover:bg-white/5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              New collection
            </button>
          )}
        </aside>

        {/* ── Main content ── */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* Toolbar */}
          <div className="shrink-0 flex items-center gap-3 px-5 py-3 border-b border-hairline bg-canvas">
            {/* Search */}
            <div className="relative flex-1 max-w-xs">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search assets or tags…"
                className="w-full bg-surface-raised border border-hairline rounded-[8px] pl-8 pr-3 py-1.5 text-[13px] text-ink placeholder:text-muted outline-none focus:border-white/30 transition-colors"
              />
              {search && (
                <button onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-ink">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Type filter */}
            <div className="flex items-center gap-1">
              {TYPE_FILTERS.map((f) => (
                <button
                  key={f.value}
                  onClick={() => setTypeFilter(f.value)}
                  className={cn(
                    'px-2.5 py-1 rounded-[6px] text-[12px] font-medium transition-colors',
                    typeFilter === f.value ? 'bg-primary text-canvas' : 'text-steel hover:bg-white/5 hover:text-ink',
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex-1" />

            {/* View toggle */}
            <div className="flex items-center rounded-[8px] border border-hairline overflow-hidden">
              <button
                onClick={() => setViewMode('grid')}
                className={cn('p-1.5 transition-colors', viewMode === 'grid' ? 'bg-white/10 text-ink' : 'text-muted hover:text-ink')}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={cn('p-1.5 transition-colors border-l border-hairline', viewMode === 'list' ? 'bg-white/10 text-ink' : 'text-muted hover:text-ink')}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Asset area */}
          <div className="flex-1 overflow-y-auto p-5">
            {filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full gap-4 text-center py-20">
                {assets.length === 0 ? (
                  <>
                    <div className="w-16 h-16 rounded-[20px] bg-surface-raised border border-hairline flex items-center justify-center">
                      <Upload className="w-7 h-7 text-steel" />
                    </div>
                    <div>
                      <p className="text-[15px] font-medium text-ink">No assets yet</p>
                      <p className="text-[13px] text-muted mt-1">Drag & drop files here or click Upload</p>
                    </div>
                    <Button onClick={() => fileInputRef.current?.click()}>
                      <Upload className="w-4 h-4" /> Upload files
                    </Button>
                  </>
                ) : (
                  <p className="text-[13px] text-muted">No assets match your filters</p>
                )}
              </div>
            ) : viewMode === 'grid' ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                <AnimatePresence mode="popLayout">
                  {filtered.map((a) => (
                    <AssetCard
                      key={a.id}
                      asset={a}
                      selected={selectedId === a.id}
                      onClick={() => setSelectedId(selectedId === a.id ? null : a.id)}
                      onDelete={() => handleDelete(a.id)}
                    />
                  ))}
                </AnimatePresence>
              </div>
            ) : (
              <div className="space-y-0.5">
                {/* List header */}
                <div className="flex items-center gap-3 px-3 pb-1.5 text-[10px] font-medium uppercase tracking-wide text-muted">
                  <div className="w-9 shrink-0" />
                  <div className="flex-1">Name</div>
                  <div className="w-16 text-right hidden sm:block">Type</div>
                  <div className="w-16 text-right">Size</div>
                  <div className="w-24 text-right hidden md:block">Added</div>
                  <div className="w-5" />
                </div>
                <AnimatePresence>
                  {filtered.map((a) => (
                    <AssetRow
                      key={a.id}
                      asset={a}
                      selected={selectedId === a.id}
                      onClick={() => setSelectedId(selectedId === a.id ? null : a.id)}
                      onDelete={() => handleDelete(a.id)}
                    />
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>

        {/* ── Detail panel ── */}
        <AnimatePresence>
          {selected && (
            <DetailPanel
              key={selected.id}
              asset={selected}
              collections={collections}
              onClose={() => setSelectedId(null)}
              onUpdate={(patch) => handleUpdate(selected.id, patch)}
              onDelete={() => handleDelete(selected.id)}
              onDownload={() => handleDownload(selected)}
            />
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
