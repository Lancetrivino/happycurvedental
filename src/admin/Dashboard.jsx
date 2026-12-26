import { Link } from 'react-router-dom'
import { ArrowRight, Plus } from '../components/Icons'
import { formatDate } from '../lib/slots'
import { dayOf, errorText, timeOf } from './api'
import { RequestCard, useActions } from './appointments'
import Day, { loadDay } from './Day'
import { Button, Loading, muted, PageTitle, panel, Problem, ring, strong, useAdmin, useLive } from './ui'

export default function Dashboard() {
  const { me, clinic, pending } = useAdmin()
  const today = dayOf()
  const day = useLive(() => loadDay(clinic.branchId, today), `day ${today}`, 20_000)
  const act = useActions(day.reload)
  const hour = Number(timeOf().slice(0, 2))
  const list = day.data?.list.filter((b) => !['cancelled', 'no_show'].includes(b.status))
  const count = (...s) => list?.filter((b) => s.includes(b.status)).length
  const waiting = pending.data?.length
  const stats = [
    [list?.length, 'Appointments today', '/admin/schedule'],
    [waiting, 'Waiting for approval', '/admin/requests'],
    [count('checked_in', 'in_chair'), 'At the clinic now', '/admin/schedule'],
    [count('completed'), 'Done today', '/admin/schedule'],
  ]
  return (
    <>
      <PageTitle actions={<Button onClick={() => act.open('add', { day: today })}><Plus /> Add patient</Button>}>
        Good {hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}, {me.role === 'receptionist' ? me.full_name.split(' ')[0] : me.full_name}
      </PageTitle>
      <ul className={`${panel} mb-8 grid grid-cols-2 gap-px overflow-hidden !bg-line dark:!bg-[#26386A] lg:grid-cols-4`}>
        {stats.map(([n, label, to]) => (
          <li key={label} className="bg-white dark:bg-[#111F42]">
            <Link to={to} className="block h-full px-5 py-4 transition-colors hover:bg-cream focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand dark:hover:bg-[#14295A]">
              <span className={`block font-display text-[32px] font-extrabold leading-none tabular-nums ${label.startsWith('Waiting') && n ? 'text-[#94641C] dark:text-sparkle' : strong}`}>{n ?? '–'}</span>
              <span className={`mt-2 block text-[14px] ${muted}`}>{label}</span>
            </Link>
          </li>
        ))}
      </ul>
      {(day.error || pending.error) && <div className="mb-6"><Problem>{errorText(day.error || pending.error)} The lists below may be out of date.</Problem></div>}
      <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_350px]">
        <section aria-labelledby="req" className={`min-w-0 xl:order-2 ${waiting === 0 ? 'order-2' : ''}`}>
          <div className="mb-3 flex min-h-[44px] items-center justify-between gap-3">
            <h2 id="req" className="text-[20px]">Requests</h2>
            {waiting > 3 && <Link to="/admin/requests" className={`flex min-h-[44px] items-center gap-1.5 rounded text-[14px] font-semibold text-brand hover:underline dark:text-sparkle ${ring}`}>See all {waiting} <ArrowRight /></Link>}
          </div>
          {!pending.data ? <Loading /> : !waiting ? <p className={`${panel} px-5 py-6 text-[14px] ${muted}`}>No requests right now. New website bookings show up here by themselves.</p>
            : <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-1">{pending.data.slice(0, 3).map((b) => <RequestCard key={b.id} b={b} act={act} />)}</div>}
        </section>
        <section aria-labelledby="today" className="min-w-0">
          <h2 id="today" className="mb-3 flex min-h-[44px] items-center text-[20px]">Today, {formatDate(today, { month: 'long', day: 'numeric' })}</h2>
          {day.data ? <Day day={today} data={day.data} hours={clinic.hours} act={act} /> : <Loading className="h-72" />}
        </section>
      </div>
      {act.sheet}
    </>
  )
}
