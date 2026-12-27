// Appointment rows and request cards, shared by the dashboard, requests and schedule.
import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { STATUS } from '../lib/status'
import { formatDate, formatTime } from '../lib/slots'
import { errorText, setStatus } from './api'
import { With } from './dentists'
import { AddSheet, ApproveSheet, DeclineSheet, lengthText, MoveSheet } from './sheets'
import { Badge, Button, Contact, muted, panel, ring, strong, useAdmin, VisitLine } from './ui'

/** Opens the side panels and changes statuses. `reload` runs after every change; `goTo` gets the day of a moved or added booking. */
export function useActions(reload, goTo) {
  const { pending, toast } = useAdmin()
  const [open, setOpen] = useState(null) // { kind, b } or { kind: 'add', day, time, patient }
  const [saving, setSaving] = useState('')
  const refresh = useCallback(() => { reload?.(); pending.reload() }, [reload, pending.reload]) // eslint-disable-line react-hooks/exhaustive-deps

  const change = async (b, to) => {
    setSaving(b.id)
    try {
      await setStatus(b.id, b.status, to)
      toast(`${b.who}: ${STATUS[to].label.toLowerCase()}.`, () => setStatus(b.id, to, b.status).then(refresh, (e) => toast(errorText(e))))
    } catch (e) {
      toast(e.message === 'not_pending' ? 'Someone else just changed this. Showing the latest.' : errorText(e))
    }
    setSaving('')
    refresh()
  }
  const close = () => { setOpen(null); refresh() }
  const done = (text, day) => { close(); toast(text); if (day) goTo?.(day) }
  const Panel = open && { approve: ApproveSheet, decline: DeclineSheet, move: MoveSheet, add: AddSheet }[open.kind]
  return { open: (kind, more) => setOpen({ kind, ...more }), change, saving, sheet: Panel && <Panel {...open} onClose={close} onDone={done} /> }
}

export function RequestCard({ b, act }) {
  const late = b.startsAt < new Date()
  return (
    <article className={`${panel} flex flex-col p-4 sm:p-5`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="break-words text-[17px] font-bold">{b.who}</h3>
          <p className="mt-0.5 text-[15px] font-semibold text-brand dark:text-sparkle">{formatDate(b.date)}, <span className="whitespace-nowrap">{formatTime(b.time)}</span></p>
        </div>
        <Contact b={b} />
      </div>
      <p className="mt-3 text-[15px]">{b.service}</p>
      <div className="mt-1"><VisitLine b={b} /></div>
      <p className={`mt-1 text-[13px] ${muted}`}>{b.phone}</p>
      {b.notes && <p className="mt-3 whitespace-pre-line break-words rounded-xl bg-cream px-3.5 py-2.5 text-[14px] dark:bg-[#0A1430]">{b.notes}</p>}
      {late && <p className="mt-3 text-[14px] font-semibold text-red-700 dark:text-red-300">This time has passed. Change the time or decline it.</p>}
      <div className="mt-auto flex flex-wrap gap-2 pt-4">
        <Button className="flex-1" onClick={() => act.open('approve', { b })}>Approve</Button>
        <Button look="secondary" className="flex-1" onClick={() => act.open('decline', { b })}>Decline</Button>
        <Button look="quiet" className="w-full sm:w-auto" onClick={() => act.open('move', { b })}>Change time</Button>
      </div>
    </article>
  )
}

const NEXT = { confirmed: ['checked_in', 'Mark arrived'], checked_in: ['in_chair', 'Move to chair'], in_chair: ['completed', 'Mark done'] }

export function AppointmentRow({ b, act, hideDentist }) {
  const next = NEXT[b.status]
  const small = `min-h-[44px] rounded-lg text-[13px] font-semibold hover:underline ${ring}`
  return (
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-3">
      <div className="min-w-0 flex-1 basis-[210px]">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          {b.patientId ? <Link to={`/admin/patients/${b.patientId}`} className={`rounded text-[16px] font-bold hover:underline ${strong} ${ring}`}>{b.who}</Link> : <span className={`text-[16px] font-bold ${strong}`}>{b.who}</span>}
          <Badge status={b.status} />
        </div>
        <p className="mt-0.5 text-[14px]">{b.service}{b.minutes !== 60 && `, ${lengthText(b.minutes)}`}</p>
        {!hideDentist && <With id={b.dentistId} />}
        <VisitLine b={b} />
        {b.notes && <p className={`mt-1 line-clamp-2 text-[13px] ${muted}`}>“{b.notes}”</p>}
        {b.status === 'confirmed' && (
          <div className="-mb-3 flex gap-5">
            <button type="button" className={`${small} text-brand dark:text-sparkle`} onClick={() => act.open('move', { b })}>Change time</button>
            {b.startsAt < new Date() && <button type="button" className={`${small} ${strong}`} onClick={() => act.change(b, 'no_show')}>No-show</button>}
            <button type="button" className={`${small} text-red-700 dark:text-red-300`} onClick={() => act.open('decline', { b })}>Cancel</button>
          </div>
        )}
      </div>
      <div className="flex items-center gap-2">
        {next && <Button look="secondary" busy={act.saving === b.id} aria-label={`${next[1]}, ${b.who}`} onClick={() => act.change(b, next[0])}>{next[1]}</Button>}
        <Contact b={b} />
      </div>
    </div>
  )
}
