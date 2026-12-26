import { errorText } from './api'
import { RequestCard, useActions } from './appointments'
import { Loading, muted, PageTitle, panel, Problem, useAdmin } from './ui'

export default function Requests() {
  const { pending } = useAdmin()
  const act = useActions()
  return (
    <>
      <PageTitle>Requests</PageTitle>
      {pending.error && <div className="mb-5"><Problem>{errorText(pending.error)}</Problem></div>}
      {!pending.data ? <Loading /> : !pending.data.length ? (
        <p className={`${panel} px-5 py-12 text-center text-[15px] ${muted}`}>No requests right now. New website bookings show up here by themselves.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{pending.data.map((b) => <RequestCard key={b.id} b={b} act={act} />)}</div>
      )}
      {act.sheet}
    </>
  )
}
