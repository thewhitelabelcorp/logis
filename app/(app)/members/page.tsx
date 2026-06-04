'use client'

import { useEffect, useState, useCallback } from 'react'
import { Topbar } from '@/components/layout/Topbar'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import {
  getMembers,
  saveMember,
  updateMember,
  deleteMember,
  getMemberTokenUsage,
  getMemberBudgetStatus,
  getTasks,
  getUser,
} from '@/lib/store'
import type { Member, Role } from '@/lib/types'

const ROLES: Role[] = ['owner', 'manager', 'contributor', 'viewer']

const ROLE_DESC: Record<Role, string> = {
  owner: 'Full admin — billing, members, all settings',
  manager: 'Create campaigns, approve content, manage budgets',
  contributor: 'Create content, use AI within budget',
  viewer: 'Read-only across all resources',
}

function initials(name: string) {
  return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
}

function MemberRow({
  member,
  isCurrentUser,
  canEdit,
  onEdit,
  onDelete,
}: {
  member: Member
  isCurrentUser: boolean
  canEdit: boolean
  onEdit: (m: Member) => void
  onDelete: (id: string) => void
}) {
  const tokensUsed = getMemberTokenUsage(member.id)
  const budgetStatus = getMemberBudgetStatus(member)
  const pct = member.tokenBudget ? Math.min((tokensUsed / member.tokenBudget) * 100, 100) : 0
  const taskCount = getTasks(member.id).length

  return (
    <div className="flex items-center gap-4 p-4 bg-canvas rounded-[10px] border border-hairline hover:border-primary/20 transition-colors">
      <div className="w-10 h-10 rounded-full bg-primary/15 flex items-center justify-center text-[13px] font-bold text-primary shrink-0">
        {initials(member.name)}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span className="text-[14px] font-semibold text-ink">{member.name}</span>
          {isCurrentUser && <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-medium">You</span>}
          <Badge status={member.role as 'owner'} label={member.role} />
        </div>
        <div className="text-[12px] text-steel">{member.email}</div>
        <div className="text-[11px] text-muted mt-0.5">{taskCount} task{taskCount !== 1 ? 's' : ''} assigned</div>
      </div>

      <div className="w-48 shrink-0">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[11px] text-steel">Token budget</span>
          {member.tokenBudget > 0 ? (
            <Badge status={budgetStatus === 'unlimited' ? 'ok' : budgetStatus} label={budgetStatus === 'unlimited' ? 'ok' : `${Math.round(pct)}%`} />
          ) : (
            <span className="text-[11px] text-muted">Unlimited</span>
          )}
        </div>
        {member.tokenBudget > 0 ? (
          <>
            <div className="w-full bg-hairline rounded-full h-1.5">
              <div
                className={[
                  'h-1.5 rounded-full transition-all',
                  budgetStatus === 'exceeded' ? 'bg-error' : budgetStatus === 'warning' ? 'bg-warning' : 'bg-primary',
                ].join(' ')}
                style={{ width: `${pct}%` }}
              />
            </div>
            <div className="flex justify-between mt-0.5">
              <span className="text-[10px] text-muted">{tokensUsed.toLocaleString()} used</span>
              <span className="text-[10px] text-muted">{member.tokenBudget.toLocaleString()} limit</span>
            </div>
          </>
        ) : (
          <div className="text-[11px] text-muted">{tokensUsed.toLocaleString()} tokens used</div>
        )}
      </div>

      {canEdit && (
        <div className="flex items-center gap-2 shrink-0">
          <Button size="sm" variant="secondary" onClick={() => onEdit(member)}>Edit</Button>
          {!isCurrentUser && (
            <Button size="sm" variant="destructive" onClick={() => onDelete(member.id)}>Remove</Button>
          )}
        </div>
      )}
    </div>
  )
}

function EditMemberModal({
  member,
  onClose,
  onSaved,
}: {
  member: Member
  onClose: () => void
  onSaved: () => void
}) {
  const [role, setRole] = useState<Role>(member.role)
  const [tokenBudget, setTokenBudget] = useState(member.tokenBudget.toString())

  function save() {
    updateMember(member.id, { role, tokenBudget: Number(tokenBudget) || 0 })
    onSaved()
    onClose()
  }

  return (
    <Modal open onClose={onClose} title={`Edit — ${member.name}`} size="sm">
      <div className="space-y-4">
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium uppercase tracking-wide text-steel">Role</label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as Role)}
            className="w-full rounded-[8px] border border-hairline bg-canvas px-3 py-2 text-[13px] text-ink outline-none focus:border-primary capitalize"
          >
            {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <p className="text-[11px] text-steel mt-0.5">{ROLE_DESC[role]}</p>
        </div>
        <Input
          label="Monthly Token Budget (0 = unlimited)"
          type="number"
          value={tokenBudget}
          onChange={(e) => setTokenBudget(e.target.value)}
          placeholder="e.g. 500000"
        />
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save}>Save Changes</Button>
        </div>
      </div>
    </Modal>
  )
}

function AddMemberModal({
  open,
  onClose,
  onAdded,
}: {
  open: boolean
  onClose: () => void
  onAdded: () => void
}) {
  const [form, setForm] = useState({
    name: '',
    email: '',
    role: 'contributor' as Role,
    tokenBudget: '200000',
  })

  function submit() {
    if (!form.name.trim() || !form.email.trim()) return
    saveMember({
      name: form.name,
      email: form.email,
      role: form.role,
      tokenBudget: Number(form.tokenBudget) || 0,
    })
    onAdded()
    onClose()
    setForm({ name: '', email: '', role: 'contributor', tokenBudget: '200000' })
  }

  return (
    <Modal open={open} onClose={onClose} title="Add Member">
      <div className="space-y-4">
        <Input
          label="Full Name"
          placeholder="Jamie Lee"
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
        />
        <Input
          label="Email"
          type="email"
          placeholder="jamie@company.com"
          value={form.email}
          onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
        />
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium uppercase tracking-wide text-steel">Role</label>
          <select
            value={form.role}
            onChange={(e) => setForm((f) => ({ ...f, role: e.target.value as Role }))}
            className="w-full rounded-[8px] border border-hairline bg-canvas px-3 py-2 text-[13px] text-ink outline-none focus:border-primary capitalize"
          >
            {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <p className="text-[11px] text-steel mt-0.5">{ROLE_DESC[form.role]}</p>
        </div>
        <Input
          label="Monthly Token Budget (0 = unlimited)"
          type="number"
          value={form.tokenBudget}
          onChange={(e) => setForm((f) => ({ ...f, tokenBudget: e.target.value }))}
        />
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={!form.name.trim() || !form.email.trim()}>Add Member</Button>
        </div>
      </div>
    </Modal>
  )
}

export default function MembersPage() {
  const [members, setMembers] = useState<Member[]>([])
  const [editing, setEditing] = useState<Member | null>(null)
  const [showAdd, setShowAdd] = useState(false)
  const user = getUser()
  const isOwner = user.role === 'owner'

  const refresh = useCallback(() => setMembers(getMembers()), [])

  useEffect(() => { refresh() }, [refresh])

  function handleDelete(id: string) {
    if (!confirm('Remove this member?')) return
    deleteMember(id)
    refresh()
  }

  const totalBudget = members.reduce((s, m) => s + (m.tokenBudget || 0), 0)
  const totalUsed = members.reduce((s, m) => s + getMemberTokenUsage(m.id), 0)

  return (
    <>
      <Topbar
        title="Members"
        action={
          isOwner ? <Button onClick={() => setShowAdd(true)}>+ Add Member</Button> : undefined
        }
      />
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: 'Total Members', value: members.length },
            { label: 'Total Token Budget', value: totalBudget > 0 ? totalBudget.toLocaleString() : 'Unlimited' },
            { label: 'Total Tokens Used', value: totalUsed.toLocaleString() },
          ].map((s) => (
            <Card key={s.label} raised>
              <div className="text-[11px] font-medium uppercase tracking-wide text-steel mb-1">{s.label}</div>
              <div className="text-[24px] font-bold text-ink">{s.value}</div>
            </Card>
          ))}
        </div>

        {!isOwner && (
          <div className="bg-surface border border-hairline rounded-[8px] px-4 py-3 text-[13px] text-steel">
            Member management is restricted to owners.
          </div>
        )}

        <div className="space-y-2">
          {members.map((m) => (
            <MemberRow
              key={m.id}
              member={m}
              isCurrentUser={m.id === user.id}
              canEdit={isOwner}
              onEdit={setEditing}
              onDelete={handleDelete}
            />
          ))}
        </div>

        <Card raised>
          <h2 className="text-[14px] font-semibold text-ink mb-4">Role Permissions</h2>
          <div className="space-y-2">
            {ROLES.map((r) => (
              <div key={r} className="flex items-start gap-3 py-2 border-b border-hairline last:border-0">
                <Badge status={r as 'owner'} label={r} />
                <span className="text-[12px] text-steel">{ROLE_DESC[r]}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {editing && (
        <EditMemberModal member={editing} onClose={() => setEditing(null)} onSaved={refresh} />
      )}

      <AddMemberModal open={showAdd} onClose={() => setShowAdd(false)} onAdded={refresh} />
    </>
  )
}
