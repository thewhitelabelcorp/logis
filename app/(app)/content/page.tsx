'use client'

import { useEffect, useState, useCallback } from 'react'
import { Topbar } from '@/components/layout/Topbar'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { getContent, updateContent, addComment, getUser } from '@/lib/store'
import type { Content, ContentStatus } from '@/lib/types'

const STATUS_FLOW: Record<ContentStatus, ContentStatus | null> = {
  draft: 'review',
  review: 'approved',
  approved: 'published',
  published: null,
  archived: null,
}

const STATUS_ACTION: Record<ContentStatus, string> = {
  draft: 'Submit for Review',
  review: 'Approve',
  approved: 'Mark Published',
  published: '',
  archived: '',
}

function ContentDetailModal({ item, onClose, onUpdate }: { item: Content; onClose: () => void; onUpdate: () => void }) {
  const [comment, setComment] = useState('')
  const user = getUser()
  const nextStatus = STATUS_FLOW[item.status]

  function advance() {
    if (!nextStatus) return
    updateContent(item.id, { status: nextStatus })
    onUpdate()
  }

  function reject() {
    updateContent(item.id, { status: 'draft' })
    onUpdate()
  }

  function submitComment() {
    if (!comment.trim()) return
    addComment(item.id, user.id, user.name, comment)
    setComment('')
    onUpdate()
  }

  function archive() {
    updateContent(item.id, { status: 'archived' })
    onUpdate()
  }

  return (
    <Modal open title={item.title} onClose={onClose} size="lg">
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Badge status={item.status} />
          <span className="text-[11px] text-muted capitalize">{item.channel} · {item.type.replace('_', ' ')}</span>
          {item.aiGenerated && <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary">AI generated</span>}
        </div>

        <div className="bg-surface rounded-[8px] p-4 text-[13px] text-ink whitespace-pre-wrap font-mono border border-hairline max-h-[300px] overflow-y-auto">
          {item.body}
        </div>

        {item.tokensUsed && (
          <div className="text-[11px] text-muted">{item.tokensUsed.toLocaleString()} tokens used · {item.model}</div>
        )}

        <div className="flex flex-wrap gap-2">
          {nextStatus && (
            <Button size="sm" onClick={advance}>{STATUS_ACTION[item.status]}</Button>
          )}
          {item.status === 'review' && (
            <Button size="sm" variant="secondary" onClick={reject}>Send Back to Draft</Button>
          )}
          {item.status !== 'archived' && item.status !== 'published' && (
            <Button size="sm" variant="ghost" onClick={archive}>Archive</Button>
          )}
        </div>

        <div className="border-t border-hairline pt-4">
          <h3 className="text-[12px] font-semibold text-ink mb-3">Comments ({item.comments.length})</h3>
          <div className="space-y-3 mb-3 max-h-[160px] overflow-y-auto">
            {item.comments.length === 0 && <p className="text-[12px] text-muted">No comments yet.</p>}
            {item.comments.map((c) => (
              <div key={c.id} className="bg-surface rounded-[8px] p-3">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[12px] font-medium text-ink">{c.authorName}</span>
                  <span className="text-[11px] text-muted">{new Date(c.createdAt).toLocaleString()}</span>
                </div>
                <p className="text-[12px] text-charcoal">{c.body}</p>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <Textarea
              placeholder="Add a comment..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="min-h-[56px] flex-1"
            />
            <Button size="sm" onClick={submitComment} disabled={!comment.trim()} className="self-end">Post</Button>
          </div>
        </div>
      </div>
    </Modal>
  )
}

export default function ContentPage() {
  const [content, setContent] = useState<Content[]>([])
  const [filter, setFilter] = useState<ContentStatus | 'all'>('all')
  const [selected, setSelected] = useState<Content | null>(null)

  const refresh = useCallback(() => setContent(getContent()), [])

  useEffect(() => { refresh() }, [refresh])

  function handleUpdate() {
    refresh()
    if (selected) {
      const updated = getContent().find((c) => c.id === selected.id)
      setSelected(updated ?? null)
    }
  }

  const filtered = filter === 'all' ? content : content.filter((c) => c.status === filter)
  const reviewCount = content.filter((c) => c.status === 'review').length

  return (
    <>
      <Topbar title="Content" />
      <div className="flex-1 overflow-y-auto p-6">
        <div className="flex gap-2 mb-5 flex-wrap">
          {(['all', 'draft', 'review', 'approved', 'published', 'archived'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={[
                'flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-[12px] font-medium transition-colors capitalize',
                filter === s ? 'bg-primary text-white' : 'bg-surface text-steel hover:bg-canvas',
              ].join(' ')}
            >
              {s}
              {s === 'review' && reviewCount > 0 && (
                <span className="bg-warning text-white text-[10px] rounded-full w-4 h-4 flex items-center justify-center font-bold">
                  {reviewCount}
                </span>
              )}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <p className="text-muted text-[13px]">No content items</p>
            <p className="text-muted text-[12px] mt-1">Generate content in the AI Studio and submit for review.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((item) => (
              <Card
                key={item.id}
                raised
                className="flex items-center justify-between cursor-pointer hover:border-primary/30 transition-colors"
                onClick={() => setSelected(item)}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-[13px] font-medium text-ink">{item.title}</span>
                    {item.aiGenerated && <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary">AI</span>}
                  </div>
                  <div className="text-[11px] text-muted capitalize">{item.channel} · {item.type.replace('_', ' ')} · {new Date(item.updatedAt).toLocaleDateString()}</div>
                  <div className="text-[12px] text-steel mt-1 line-clamp-1">{item.body}</div>
                </div>
                <div className="flex items-center gap-3 ml-4 shrink-0">
                  {item.comments.length > 0 && (
                    <span className="text-[11px] text-muted">{item.comments.length} comment{item.comments.length !== 1 ? 's' : ''}</span>
                  )}
                  <Badge status={item.status} />
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {selected && (
        <ContentDetailModal
          item={selected}
          onClose={() => setSelected(null)}
          onUpdate={handleUpdate}
        />
      )}
    </>
  )
}
