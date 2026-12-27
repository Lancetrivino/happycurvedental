import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronRight, Plus, Search } from '../components/Icons'
import { formatDate } from '../lib/slots'
import { dayOf, errorText, getMatches, getPatientCounts, getPatients, PAGE, prettyPhone } from './api'
import { Chips, With } from './dentists'
import { PatientForm } from './PatientPage'
import { Button, Loading, muted, Note, PageTitle, panel, Problem, Sheet, strong, useAdmin, useLive } from './ui'

const DATE = { month: 'short', day: 'numeric', year: 'numeric' }

function NewPatient({ onClose }) {
  const { clinic, toast } = useAdmin()
  const nav = useNavigate()
  const [similar, setSimilar] = useState([])
  const check = async (v) => {
    if (similar.length) return true // staff already saw them
    const m = await getMatches(clinic.clinicId, `${v.first_name} ${v.last_name}`, v.phone)
    setSimilar(m)
    return !m.length
  }
  return (
    <Sheet title="New patient" onClose={onClose}>
      <PatientForm check={check} submitLabel={similar.length ? 'Add as a new patient' : 'Add patient'} onSaved={(id) => { toast('Patient added.'); nav(`/admin/patients/${id}`) }}>
        {similar.length > 0 && (
          <Note>
            You may already have this patient:
            {similar.map((m) => <Link key={m.patient_id} to={`/admin/patients/${m.patient_id}`} className="mt-1 block font-bold underline underline-offset-2">{m.full_name}, {prettyPhone(m.phone)}</Link>)}
          </Note>
        )}
      </PatientForm>
    </Sheet>
  )
}

export default function Patients() {
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [adding, setAdding] = useState(false)
  const { clinic, dentists } = useAdmin()
  const [params, setParams] = useSearchParams()
  const who = params.get('dentist') ?? ''
  const gone = clinic.dentists.filter((d) => !d.active) // dentists who left can still have patients
  const counts = useLive(() => getPatientCounts(), 'counts').data ?? {}
  useEffect(() => {
    const t = setTimeout(() => { setSearch(query.trim()); setPage(0) }, 250)
    return () => clearTimeout(t)
  }, [query])
  const { data, error } = useLive(() => getPatients(search, page, who), `${page} ${who} ${search}`)
  const total = data?.[0]?.total ?? 0
  return (
    <>
      <PageTitle actions={<Button onClick={() => setAdding(true)}><Plus /> New patient</Button>}>Patients</PageTitle>
      <div className="relative mb-4 max-w-md">
        <Search className={`pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 ${muted}`} />
        <input type="search" aria-label="Search patients" className="field !bg-white !pl-11 dark:!bg-[#111F42]" placeholder="Search by name or phone" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {(dentists.length > 1 || gone.some((d) => counts[d.id])) && (
        <div className="mb-4"><Chips label="Dentist" value={who} onChange={(k) => { setPage(0); setParams(k ? { dentist: k } : {}, { replace: true }) }}
          options={[['', 'All patients', counts.all], ...dentists.map((d) => [d.id, d.name, counts[d.id] ?? 0]), ...gone.filter((d) => counts[d.id]).map((d) => [d.id, `${d.name} (left)`, counts[d.id]]), ...(counts.none ? [['none', 'No dentist yet', counts.none]] : [])]} /></div>
      )}
      {error ? <Problem>{errorText(error)}</Problem> : !data ? <Loading className="h-72" /> : !data.length ? (
        <p className={`${panel} px-5 py-12 text-center text-[15px] ${muted}`}>{search ? `No patients match “${search}”.` : who ? 'No patients with this dentist yet.' : 'No patients yet. Approving a booking adds the patient here.'}</p>
      ) : (
        <>
          <ul className={`${panel} divide-y divide-line overflow-hidden dark:divide-[#26386A]`}>
            {data.map((p) => (
              <li key={p.id}>
                <Link to={`/admin/patients/${p.id}`} className="grid items-center gap-x-5 gap-y-1 px-4 py-3.5 transition-colors hover:bg-cream focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand dark:hover:bg-[#14295A] sm:px-5 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_20px]">
                  <span className="min-w-0"><span className={`block break-words text-[16px] font-bold ${strong}`}>{p.last_name}, {p.first_name}</span><span className={`block text-[14px] ${muted}`}>{prettyPhone(p.phone)}</span><With id={p.dentist_id} /></span>
                  <span className={`text-[14px] ${muted}`}>{p.last_visit ? `Last visit ${formatDate(dayOf(p.last_visit), DATE)}` : 'No visits yet'}</span>
                  <span className={`text-[14px] font-semibold ${p.next_visit ? 'text-brand dark:text-sparkle' : 'hidden md:block'}`}>{p.next_visit && `Next visit ${formatDate(dayOf(p.next_visit))}`}</span>
                  <ChevronRight className={`hidden h-5 w-5 md:block ${muted}`} />
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex items-center justify-between gap-3">
            <p role="status" className={`text-[14px] ${muted}`}>{total} patient{total === 1 ? '' : 's'}</p>
            {total > PAGE && <div className="flex gap-2"><Button look="secondary" disabled={!page} onClick={() => setPage(page - 1)}>Previous</Button><Button look="secondary" disabled={(page + 1) * PAGE >= total} onClick={() => setPage(page + 1)}>Next</Button></div>}
          </div>
        </>
      )}
      {adding && <NewPatient onClose={() => setAdding(false)} />}
    </>
  )
}
