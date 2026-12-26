import { useState } from 'react'
import { Check, Close } from './Icons'
import { bookableServices, categories, startingPrice } from '../data/services'

// Booking step 1: category pills, then the services in that category as cards.
// Patients can pick several services; tapping a picked card again removes it.
// Reads everything from services.js. The consultation (no fixed price) gets its own group.
const consultation = bookableServices.find((s) => s.slug === 'consultation')

// A function, because prices can load after the page opens (see lib/clinicInfo.js).
const getGroups = () => [
  {
    slug: 'consultation',
    name: 'Check-up',
    services: [{ ...consultation, note: 'Not sure what you need? Start here.' }],
  },
  ...categories.map((c) => ({
    slug: c.slug,
    name: c.name,
    services: c.services.map((s) => ({ slug: s.slug, name: s.name, note: startingPrice(s) })),
  })),
]


export default function ServicePicker({ value, onChange }) {
  const groups = getGroups()
  const allServices = groups.flatMap((g) => g.services)
  const groupOf = (serviceSlug) => groups.find((g) => g.services.some((s) => s.slug === serviceSlug))
  const [active, setActive] = useState(() => (groupOf(value[0]) || groups[0]).slug)
  const group = groups.find((g) => g.slug === active)

  const toggle = (slug) => onChange(value.includes(slug) ? value.filter((s) => s !== slug) : [...value, slug])
  const picked = value.map((slug) => allServices.find((s) => s.slug === slug)).filter(Boolean)

  return (
    <div>
      <p className="text-[14px] text-muted dark:text-[#B4BCD0]">Pick one or more. Tap a service again to remove it.</p>

      {/* Categories */}
      <div className="-mx-5 mt-4 overflow-x-auto px-5 pb-1 md:mx-0 md:px-0">
        <div className="flex w-max gap-2 md:w-auto md:flex-wrap" role="group" aria-label="Service category">
          {groups.map((g) => {
            const on = g.slug === active
            const count = g.services.filter((s) => value.includes(s.slug)).length
            return (
              <button
                type="button"
                key={g.slug}
                aria-pressed={on}
                onClick={() => setActive(g.slug)}
                className={`flex items-center gap-2 whitespace-nowrap rounded-full border px-4 py-2 text-[14px] font-semibold transition duration-300 ease-lux ${
                  on ? 'border-navy dark:border-brand bg-navy dark:bg-brand text-white' : 'border-line dark:border-[#26386A] bg-white dark:bg-[#111F42] text-navy dark:text-[#F4EFE6] hover:border-brand'
                }`}
              >
                {g.name}
                {count > 0 && (
                  <span
                    className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold ${
                      on ? 'bg-sky text-navy' : 'bg-brand text-white'
                    }`}
                  >
                    {count}
                    <span className="sr-only"> selected</span>
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Services in the chosen category; key replays the soft entrance */}
      <div key={active} className="mt-5 grid gap-3 sm:grid-cols-2" role="group" aria-label={`${group.name} services`}>
        {group.services.map((s, i) => {
          const on = value.includes(s.slug)
          return (
            <button
              type="button"
              key={s.slug}
              role="checkbox"
              aria-checked={on}
              onClick={() => toggle(s.slug)}
              style={{ animationDelay: `${i * 70}ms` }}
              className={`group flex animate-rise items-center justify-between gap-4 rounded-2xl border p-5 text-left transition duration-300 ease-lux ${
                on
                  ? 'border-navy dark:border-brand bg-navy dark:bg-brand text-white shadow-[0_14px_32px_rgba(16,43,102,0.22)] dark:shadow-black/30'
                  : 'border-line dark:border-[#26386A] bg-white dark:bg-[#111F42] hover:-translate-y-0.5 hover:border-brand hover:shadow-[0_12px_28px_rgba(16,43,102,0.08)] dark:shadow-black/30'
              }`}
            >
              <span>
                <span className={`block text-[16px] font-semibold ${on ? 'text-white' : 'text-navy dark:text-[#F4EFE6]'}`}>{s.name}</span>
                <span className={`mt-1 block text-[13.5px] ${on ? 'text-sky' : 'text-muted dark:text-[#B4BCD0]'}`}>{s.note}</span>
              </span>
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition duration-300 ease-lux ${
                  on ? 'border-sky bg-sky text-navy' : 'border-line dark:border-[#26386A] text-transparent group-hover:border-brand'
                }`}
                aria-hidden="true"
              >
                <Check className="h-3.5 w-3.5" />
              </span>
            </button>
          )
        })}
      </div>

      {/* Everything picked, across categories */}
      {picked.length > 0 && (
        <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-line dark:border-[#26386A] pt-5">
          <p className="mr-1 text-[13px] font-semibold text-muted dark:text-[#B4BCD0]">
            Your selection ({picked.length}):
          </p>
          {picked.map((s) => (
            <span
              key={s.slug}
              className="inline-flex animate-drop items-center gap-1.5 rounded-full bg-ice dark:bg-[#14295A] py-1.5 pl-3.5 pr-1.5 text-[13.5px] font-medium text-navy dark:text-[#F4EFE6]"
            >
              {s.name}
              <button
                type="button"
                onClick={() => toggle(s.slug)}
                aria-label={`Remove ${s.name}`}
                className="flex h-6 w-6 items-center justify-center rounded-full text-muted dark:text-[#B4BCD0] transition duration-300 ease-lux hover:bg-white dark:hover:bg-[#111F42] hover:text-navy dark:hover:text-[#F4EFE6]"
              >
                <Close className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
