import { Link } from 'react-router-dom'
import Logo from './Logo'
import { Facebook, Instagram } from './Icons'
import { clinic } from '../data/clinic'
import { categories } from '../data/services'

export default function Footer() {
  const col = 'text-[11px] font-bold uppercase tracking-[0.14em] text-sparkle'
  const link = 'text-[15px] text-white/90 hover:text-white'
  return (
    <footer className="bg-navy text-white">
      <div className="container-x py-16 md:py-20">
        <div className="flex flex-col justify-between gap-12 lg:flex-row">
          <div className="max-w-sm">
            <Logo light />
            <p className="mt-5 text-[15px] leading-relaxed text-sky">
              {clinic.tagline}.
              <br />
              {clinic.address.line1}
              <br />
              {clinic.address.line2}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3 md:gap-16">
            <div>
              <p className={col}>Services</p>
              <ul className="mt-4 space-y-3">
                {categories.slice(0, 5).map((c) => (
                  <li key={c.slug}>
                    <Link to={`/services/${c.slug}`} className={link}>
                      {c.name}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link to="/prices" className={link}>
                    Price list
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <p className={col}>Clinic</p>
              <ul className="mt-4 space-y-3">
                <li><Link to="/about" className={link}>About us</Link></li>
                <li><Link to="/about#dentists" className={link}>Our dentist</Link></li>
                <li><Link to="/contact" className={link}>Contact</Link></li>
                <li><Link to="/book" className={link}>Book online</Link></li>
              </ul>
            </div>
            <div>
              <p className={col}>Follow</p>
              <ul className="mt-4 flex gap-3">
                {[
                  [clinic.social.facebook, 'Facebook', Facebook],
                  [clinic.social.instagram, 'Instagram', Instagram],
                ].map(([href, label, Icon]) => (
                  <li key={label}>
                    <a
                      href={href}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`${clinic.shortName} on ${label}`}
                      title={label}
                      className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 text-white transition duration-300 ease-lux hover:-translate-y-0.5 hover:border-white hover:bg-white hover:text-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-sky"
                    >
                      <Icon className="h-5 w-5" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
        <div className="mt-14 flex flex-col justify-between gap-3 border-t border-white/15 pt-7 text-[13px] text-sky sm:flex-row">
          <p>© {new Date().getFullYear()} {clinic.name}. All rights reserved.</p>
          <Link to="/privacy" className="hover:text-white">Privacy policy</Link>
        </div>
      </div>
    </footer>
  )
}
