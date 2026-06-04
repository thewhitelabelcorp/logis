'use client'

import type { Asset, AssetCollection, AssetType } from './types'

// ─── IndexedDB (file blobs) ───────────────────────────────────────────────────

const IDB_NAME = 'mktgos_dam'
const IDB_STORE = 'files'

function openIDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') return reject(new Error('SSR'))
    const req = indexedDB.open(IDB_NAME, 1)
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) {
        req.result.createObjectStore(IDB_STORE)
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function idbPut(id: string, blob: Blob): Promise<void> {
  const db = await openIDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite')
    tx.objectStore(IDB_STORE).put(blob, id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function idbGet(id: string): Promise<Blob | null> {
  const db = await openIDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly')
    const req = tx.objectStore(IDB_STORE).get(id)
    req.onsuccess = () => resolve((req.result as Blob) ?? null)
    req.onerror = () => reject(req.error)
  })
}

export async function idbDelete(id: string): Promise<void> {
  const db = await openIDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite')
    tx.objectStore(IDB_STORE).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

// ─── localStorage (metadata) ──────────────────────────────────────────────────

const ASSET_KEY = 'mktgos_assets_meta'
const COL_KEY = 'mktgos_asset_cols'

function lsRead<T>(key: string, fb: T): T {
  if (typeof window === 'undefined') return fb
  try { const r = localStorage.getItem(key); return r ? JSON.parse(r) : fb } catch { return fb }
}
function lsWrite<T>(key: string, v: T) {
  if (typeof window === 'undefined') return
  localStorage.setItem(key, JSON.stringify(v))
}

// Assets
export function getAssets(): Asset[] { return lsRead<Asset[]>(ASSET_KEY, []) }

export function saveAssetMeta(asset: Asset): void {
  const all = getAssets()
  const idx = all.findIndex((a) => a.id === asset.id)
  idx >= 0 ? (all[idx] = asset) : all.unshift(asset)
  lsWrite(ASSET_KEY, all)
}

export function updateAssetMeta(id: string, patch: Partial<Asset>): void {
  lsWrite(ASSET_KEY, getAssets().map((a) => a.id === id ? { ...a, ...patch, updatedAt: new Date().toISOString() } : a))
}

export function deleteAssetMeta(id: string): void {
  lsWrite(ASSET_KEY, getAssets().filter((a) => a.id !== id))
}

// Collections
export function getCollections(): AssetCollection[] { return lsRead<AssetCollection[]>(COL_KEY, []) }

export function saveCollection(data: Omit<AssetCollection, 'id' | 'createdAt'>): AssetCollection {
  const c: AssetCollection = { ...data, id: `col_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`, createdAt: new Date().toISOString() }
  lsWrite(COL_KEY, [...getCollections(), c])
  return c
}

export function deleteCollectionById(id: string): void {
  lsWrite(COL_KEY, getCollections().filter((c) => c.id !== id))
  lsWrite(ASSET_KEY, getAssets().map((a) => a.collectionId === id ? { ...a, collectionId: undefined } : a))
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function getAssetType(mime: string): AssetType {
  if (mime.startsWith('image/')) return 'image'
  if (mime.startsWith('video/')) return 'video'
  if (mime.startsWith('audio/')) return 'audio'
  if (mime.startsWith('font/') || mime.includes('font')) return 'font'
  if (mime === 'application/pdf' || mime.startsWith('text/') || mime.includes('document') || mime.includes('word') || mime.includes('sheet') || mime.includes('presentation')) return 'document'
  return 'other'
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export async function generateThumbnail(file: File): Promise<string | undefined> {
  if (!file.type.startsWith('image/')) return undefined
  if (file.type === 'image/svg+xml') {
    return new Promise((resolve) => {
      const r = new FileReader()
      r.onload = (e) => resolve(e.target?.result as string)
      r.readAsDataURL(file)
    })
  }
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const MAX = 400
      const ratio = Math.min(MAX / img.width, MAX / img.height, 1)
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * ratio)
      c.height = Math.round(img.height * ratio)
      c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      resolve(c.toDataURL('image/webp', 0.8))
    }
    img.onerror = () => { URL.revokeObjectURL(url); resolve(undefined) }
    img.src = url
  })
}

export async function getImageDimensions(file: File): Promise<{ width: number; height: number } | undefined> {
  if (!file.type.startsWith('image/')) return undefined
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => { URL.revokeObjectURL(url); resolve({ width: img.naturalWidth, height: img.naturalHeight }) }
    img.onerror = () => { URL.revokeObjectURL(url); resolve(undefined) }
    img.src = url
  })
}
