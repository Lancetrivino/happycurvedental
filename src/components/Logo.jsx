import { Link } from 'react-router-dom'

// Drawn after the clinic's logo: a navy badge with the gold "happy curve" smile, and the lowercase wordmark.
// TODO(client): swap in the official logo file (SVG/PNG) when the clinic sends it.
// `to` defaults to the home page; the admin dashboard passes to="/admin" (with its own label and onClick).
export function LogoMark({ className = 'h-10 w-10' }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <circle cx="24" cy="24" r="23" fill="#102B66" />
      <circle cx="24" cy="24" r="21" fill="none" stroke="#FFFFFF" strokeOpacity="0.18" strokeWidth="1" />
      {/* the smile, with small curled ends like the logo */}
      <path d="M12.5 21.5c3 6.2 7 9.3 11.5 9.3s8.5-3.1 11.5-9.3" fill="none" stroke="#D4A04E" strokeWidth="3" strokeLinecap="round" />
      <path d="M10.2 22.6c-.6-2.6.4-4.6 2.6-5.3" fill="none" stroke="#D4A04E" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M37.8 22.6c.6-2.6-.4-4.6-2.6-5.3" fill="none" stroke="#D4A04E" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  )
}

export default function Logo({ light = false, to = '/', label = 'The Happy Curve Dental Clinic, home', onClick }) {
  return (
    <Link to={to} onClick={onClick} className="flex shrink-0 items-center gap-3" aria-label={label}>
      <LogoMark className="h-10 w-10 shrink-0" />
      <span className="leading-none">
        <span className={`block font-display text-[22px] font-black lowercase tracking-tight ${light ? 'text-white' : 'text-navy dark:text-[#F4EFE6]'}`}>
          happy curve
        </span>
        <span className={`logo-sub mt-1 block text-[9.5px] font-bold tracking-[0.2em] ${light ? 'text-sky' : 'text-sparkle'}`}>
          DENTAL CLINIC
        </span>
      </span>
    </Link>
  )
}
