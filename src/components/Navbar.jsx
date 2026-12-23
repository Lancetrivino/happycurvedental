import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Logo from './Logo'
import ThemeToggle from './ThemeToggle'
import { ChevronDown, ChevronRight, Close, Menu } from './Icons'
import { categories, servicePath } from '../data/services'
import { clinic } from '../data/clinic'

const aboutLinks = [
  { label: 'About Happy Curve', to: '/about' },
  { label: 'Meet Our Dentist', to: '/about#dentists' },
  { label: 'Clinic Location', to: '/contact' },
]

// Desktop dropdown that opens on hover (with a short close delay) and on click/keyboard.
function useHoverMenu() {
  const [open, setOpen] = useState(false)
  const timer = useRef()
  const show = () => {
    clearTimeout(timer.current)
    setOpen(true)
  }
  const hide = () => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setOpen(false), 160)
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  return { open, setOpen, show, hide }
}

function ServicesMenu() {
  const { open, setOpen, show, hide } = useHoverMenu()
  const [active, setActive] = useState(categories[0].slug)
  const current = categories.find((c) => c.slug === active)

  return (
    <div className="relative" onMouseEnter={show} onMouseLeave={hide}>
      <button
        type="button"
        className={`flex items-center gap-1.5 text-[15px] font-medium transition hover:text-brand dark:hover:text-sparkle ${open ? 'text-brand dark:text-sparkle' : 'text-ink dark:text-[#F4EFE6]'}`}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
      >
        Services <ChevronDown className={`h-4 w-4 transition ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute left-[-16px] top-full pt-4" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
          <div className="flex animate-drop overflow-hidden rounded-2xl border border-line dark:border-[#26386A] bg-white dark:bg-[#111F42] shadow-[0_20px_44px_rgba(16,43,102,0.16)] dark:shadow-black/30">
            <ul className="w-[300px] p-2.5" role="menu">
              {categories.map((c) => (
                <li key={c.slug} role="none">
                  <Link
                    role="menuitem"
                    to={`/services/${c.slug}`}
                    onMouseEnter={() => setActive(c.slug)}
                    onFocus={() => setActive(c.slug)}
                    onClick={() => setOpen(false)}
                    className={`flex items-center justify-between rounded-xl px-3.5 py-3 transition ${
                      active === c.slug ? 'bg-ice dark:bg-[#14295A]' : 'hover:bg-ice dark:hover:bg-[#14295A]'
                    }`}
                  >
                    <span>
                      <span className="block text-[15px] font-semibold text-navy dark:text-[#F4EFE6]">{c.name}</span>
                      <span className="block text-[12.5px] text-muted dark:text-[#B4BCD0]">{c.blurb}</span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-brand dark:text-sparkle" />
                  </Link>
                </li>
              ))}
              <li role="none" className="mt-1 border-t border-line dark:border-[#26386A] pt-1">
                <Link
                  role="menuitem"
                  to="/prices"
                  onClick={() => setOpen(false)}
                  className="block rounded-xl px-3.5 py-3 text-[15px] font-bold text-brand dark:text-sparkle hover:bg-ice dark:hover:bg-[#14295A]"
                >
                  Price List of Dental Services
                </Link>
              </li>
            </ul>

            {/* Flyout submenu for the hovered category */}
            <div className="w-[270px] border-l border-line dark:border-[#26386A] bg-cream dark:bg-[#0A1430] p-2.5">
              <p className="px-3.5 pb-1 pt-3 text-[11px] font-bold uppercase tracking-[0.14em] text-muted dark:text-[#B4BCD0]">
                {current.name}
              </p>
              <ul role="menu">
                {current.services.map((s) => (
                  <li key={s.slug} role="none">
                    <Link
                      role="menuitem"
                      to={servicePath(current.slug, s.slug)}
                      onClick={() => setOpen(false)}
                      className="block rounded-xl px-3.5 py-2.5 text-[14.5px] font-medium text-ink dark:text-[#F4EFE6] transition hover:bg-white dark:hover:bg-[#111F42] hover:text-brand dark:hover:text-sparkle"
                    >
                      {s.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function AboutMenu() {
  const { open, setOpen, show, hide } = useHoverMenu()
  return (
    <div className="relative" onMouseEnter={show} onMouseLeave={hide}>
      <button
        type="button"
        className={`flex items-center gap-1.5 text-[15px] font-medium transition hover:text-brand dark:hover:text-sparkle ${open ? 'text-brand dark:text-sparkle' : 'text-ink dark:text-[#F4EFE6]'}`}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
      >
        About Us <ChevronDown className={`h-4 w-4 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute left-[-16px] top-full pt-4">
          <ul className="w-[240px] animate-drop rounded-2xl border border-line dark:border-[#26386A] bg-white dark:bg-[#111F42] p-2.5 shadow-[0_20px_44px_rgba(16,43,102,0.16)] dark:shadow-black/30" role="menu">
            {aboutLinks.map((l) => (
              <li key={l.to} role="none">
                <Link
                  role="menuitem"
                  to={l.to}
                  onClick={() => setOpen(false)}
                  className="block rounded-xl px-3.5 py-2.5 text-[15px] font-semibold text-navy dark:text-[#F4EFE6] hover:bg-ice dark:hover:bg-[#14295A]"
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

// Phone menu: accordion instead of hover.
function MobileMenu({ onClose }) {
  const [servicesOpen, setServicesOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)
  const [cat, setCat] = useState(null)

  const row = 'flex w-full items-center justify-between py-4 text-left text-[17px] font-semibold text-navy dark:text-[#F4EFE6]'

  return (
    <div className="fixed inset-x-0 bottom-0 top-[72px] z-40 animate-slide overflow-y-auto bg-white dark:bg-[#111F42] px-5 pb-10 lg:hidden">
      <nav aria-label="Mobile">
        <div className="border-b border-line dark:border-[#26386A]">
          <button className={row} aria-expanded={servicesOpen} onClick={() => setServicesOpen((o) => !o)}>
            Services <ChevronDown className={`h-5 w-5 transition ${servicesOpen ? 'rotate-180' : ''}`} />
          </button>
          {servicesOpen && (
            <div className="pb-3">
              {categories.map((c) => (
                <div key={c.slug} className="rounded-xl bg-cream dark:bg-[#0A1430] mb-2">
                  <button
                    className="flex w-full items-center justify-between px-4 py-3 text-left text-[15px] font-semibold text-navy dark:text-[#F4EFE6]"
                    aria-expanded={cat === c.slug}
                    onClick={() => setCat(cat === c.slug ? null : c.slug)}
                  >
                    {c.name}
                    <ChevronDown className={`h-4 w-4 text-brand dark:text-sparkle transition ${cat === c.slug ? 'rotate-180' : ''}`} />
                  </button>
                  {cat === c.slug && (
                    <ul className="px-4 pb-3">
                      <li>
                        <Link to={`/services/${c.slug}`} onClick={onClose} className="block py-2 text-[14.5px] font-semibold text-brand dark:text-sparkle">
                          All {c.name}
                        </Link>
                      </li>
                      {c.services.map((s) => (
                        <li key={s.slug}>
                          <Link
                            to={servicePath(c.slug, s.slug)}
                            onClick={onClose}
                            className="block py-2 text-[14.5px] text-ink dark:text-[#F4EFE6]"
                          >
                            {s.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
              <Link to="/prices" onClick={onClose} className="block px-4 py-3 text-[15px] font-bold text-brand dark:text-sparkle">
                Price List of Dental Services
              </Link>
            </div>
          )}
        </div>

        <div className="border-b border-line dark:border-[#26386A]">
          <button className={row} aria-expanded={aboutOpen} onClick={() => setAboutOpen((o) => !o)}>
            About Us <ChevronDown className={`h-5 w-5 transition ${aboutOpen ? 'rotate-180' : ''}`} />
          </button>
          {aboutOpen && (
            <ul className="pb-3">
              {aboutLinks.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} onClick={onClose} className="block px-4 py-2.5 text-[15px] text-ink dark:text-[#F4EFE6]">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <Link to="/about#dentists" onClick={onClose} className={`${row} border-b border-line dark:border-[#26386A]`}>
          Our Dentist
        </Link>
        <Link to="/contact" onClick={onClose} className={`${row} border-b border-line dark:border-[#26386A]`}>
          Contact
        </Link>

        <div className="flex items-center justify-between border-b border-line dark:border-[#26386A] py-3">
          <span className="text-[15px] font-semibold text-navy dark:text-[#F4EFE6]">Appearance</span>
          <ThemeToggle />
        </div>

        <div className="mt-6 grid gap-3">
          <Link to="/book" onClick={onClose} className="btn-primary w-full">
            Book an appointment
          </Link>
          <a href={clinic.phoneHref} className="btn-secondary w-full">
            Call {clinic.phone}
          </a>
        </div>
      </nav>
    </div>
  )
}

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()

  useEffect(() => setMobileOpen(false), [location.pathname, location.hash])
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : ''
  }, [mobileOpen])

  // The mobile menu is rendered outside <header>: backdrop-blur on the header would
  // otherwise trap the fixed-position panel inside the 72px header.
  return (
    <>
    <header className="sticky top-0 z-50 border-b border-line/60 dark:border-[#26386A]/60 bg-cream/95 dark:bg-[#0A1430]/95 backdrop-blur">
      <div className="container-x flex h-[72px] items-center justify-between lg:h-[88px]">
        <Logo />

        <nav aria-label="Main" className="hidden items-center gap-6 lg:flex xl:gap-8">
          <ServicesMenu />
          <AboutMenu />
          <Link to="/about#dentists" className="text-[15px] font-medium text-ink dark:text-[#F4EFE6] hover:text-brand dark:hover:text-sparkle">
            Our Dentist
          </Link>
          <Link to="/prices" className="text-[15px] font-medium text-ink dark:text-[#F4EFE6] hover:text-brand dark:hover:text-sparkle">
            Prices
          </Link>
          <Link to="/contact" className="text-[15px] font-medium text-ink dark:text-[#F4EFE6] hover:text-brand dark:hover:text-sparkle">
            Contact
          </Link>
        </nav>

        <div className="hidden items-center gap-6 lg:flex">
          <a href={clinic.phoneHref} className="text-[15px] font-semibold text-navy dark:text-[#F4EFE6] hover:text-brand dark:hover:text-sparkle">
            {clinic.phone}
          </a>
          <ThemeToggle />
          <Link to="/book" className="btn-primary">
            Book now
          </Link>
        </div>

        <button
          className="rounded-full p-2 text-navy dark:text-[#F4EFE6] lg:hidden"
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((o) => !o)}
        >
          {mobileOpen ? <Close /> : <Menu />}
        </button>
      </div>
    </header>
    {mobileOpen && <MobileMenu onClose={() => setMobileOpen(false)} />}
    </>
  )
}
