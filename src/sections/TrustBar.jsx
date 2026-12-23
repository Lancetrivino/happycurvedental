import { Sparkle } from '../components/Icons'

const items = ['General & cosmetic dentistry', 'Root canal treatment', 'Book online 24/7', 'Galicia III, Mendez, Cavite']

export default function TrustBar() {
  return (
    <div className="bg-navy">
      <ul className="container-x grid grid-cols-2 gap-x-6 gap-y-3 py-6 md:flex md:justify-between md:py-7">
        {items.map((t) => (
          <li key={t} className="flex items-center gap-3 text-[14px] font-medium text-white md:text-[15px]">
            <Sparkle className="h-3 w-3 shrink-0 text-sparkle" />
            {t}
          </li>
        ))}
      </ul>
    </div>
  )
}
