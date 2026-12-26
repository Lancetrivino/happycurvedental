// Original tooth drawings (SVG) and the round five-part surface diagram used on dental charts.
import { isMissing, MARKS, toothInfo } from './teeth'

// Drawn as upper teeth (roots up); lower teeth are flipped. `back` is the root behind the others, `lines` are the fine grooves.
const MOLAR = 'M6 47C3 54 2.5 64 5.5 71 7.5 76.5 12 78.5 16 76.5 18.5 75.2 20 74 22 74 24 74 25.5 75.2 28 76.5 32 78.5 36.5 76.5 38.5 71 41.5 64 41 54 38 47 34 44 28 45.5 22 45.5 16 45.5 10 44 6 47Z'
const SHAPES = {
  molar: {
    back: 'M15 48C16 28 19 9 22 5 25 9 28 28 29 48Z',
    root: 'M6.5 49C6 34 5 17 9.5 6.5 10.5 4.5 12.5 4.5 13.5 7 17 16 17.5 27 20 36 21 39 23 39 24 36 26.5 27 27 16 30.5 7 31.5 4.5 33.5 4.5 34.5 6.5 39 17 38 34 37.5 49Z',
    crown: MOLAR, lines: 'M22 73.5C22 68.5 21.4 65 19.6 62',
    canals: ['M11.6 13C12.5 28 14 40 18 51', 'M32.4 13C31.5 28 30 40 26 51'],
  },
  lowerMolar: {
    root: 'M7 49C6 33 7 17 11.5 6 12.5 4 14.5 4.2 15.5 6.5 18.5 15 18 25 20 34 21 37.5 23 37.5 24 34 26 25 25.5 15 28.5 6.5 29.5 4.2 31.5 4 32.5 6 37 17 38 33 37 49Z',
    crown: MOLAR, lines: 'M22 73.5C22 68.5 21.4 65 19.6 62',
    canals: ['M13.3 13C13.5 28 15 40 18 51', 'M30.7 13C30.5 28 29 40 26 51'],
  },
  premolar: {
    root: 'M13 49C12.5 32 16 14 20.2 5.5 21.2 3.6 22.8 3.6 23.8 5.5 28 14 31.5 32 31 49Z',
    crown: 'M12.5 47C9.5 54 9 64 12 70.5 14.5 75 18.5 77.5 22 79 25.5 77.5 29.5 75 32 70.5 35 64 34.5 54 31.5 47 26 44.5 18 44.5 12.5 47Z',
    lines: 'M17 71C18.4 69.6 18.8 67.5 18.6 65M27 71C25.6 69.6 25.2 67.5 25.4 65', canals: ['M22 12v41'],
  },
  canine: {
    root: 'M13.5 49C13 31 16.5 11 20.4 2.6 21.3 1 22.7 1 23.6 2.6 27.5 11 31 31 30.5 49Z',
    crown: 'M13 47C10 55 10 64 13 70 16 75.5 19.5 79 22 81 24.5 79 28 75.5 31 70 34 64 34 55 31 47 26 44 18 44 13 47Z',
    lines: 'M22 76C21.4 71 21.4 66 22 61', canals: ['M22 9v45'],
  },
  incisor: {
    root: 'M14.5 49C14 34 17 16 20.3 8 21.2 6 22.8 6 23.7 8 27 16 30 34 29.5 49Z',
    crown: 'M14 47C11.5 56 10.5 67 11 74.5 11.2 77.5 13 78.5 15.5 78.7 20 79.2 24 79.2 28.5 78.7 31 78.5 32.8 77.5 33 74.5 33.5 67 32.5 56 30 47 25.5 44 18.5 44 14 47Z',
    lines: 'M18.4 75.5C18 72.5 18 70 18.4 67.5M25.6 75.5C26 72.5 26 70 25.6 67.5', canals: ['M22 15v38'],
  },
}

/** Shared shading. Render once on any page that shows ToothDrawing. */
export const ToothShades = () => (
  <svg width="0" height="0" className="absolute" aria-hidden="true">
    <defs>
      <radialGradient id="tooth-enamel" cx="0.4" cy="0.62" r="0.75"><stop offset="0" stopColor="#FFFFFF" /><stop offset="0.55" stopColor="#FCF8EF" /><stop offset="1" stopColor="#E8DCC5" /></radialGradient>
      <radialGradient id="tooth-work" cx="0.4" cy="0.62" r="0.75"><stop offset="0" stopColor="#EAF2FF" /><stop offset="0.55" stopColor="#C3D8F8" /><stop offset="1" stopColor="#8FB2EA" /></radialGradient>
      <linearGradient id="tooth-root" x1="0" x2="1"><stop offset="0" stopColor="#E3D0AB" /><stop offset="0.4" stopColor="#F6ECD6" /><stop offset="1" stopColor="#DFCAA2" /></linearGradient>
      <linearGradient id="tooth-metal" x1="0" x2="1"><stop offset="0" stopColor="#8D99B0" /><stop offset="0.4" stopColor="#E3E8F0" /><stop offset="1" stopColor="#7C89A2" /></linearGradient>
    </defs>
  </svg>
)

export function ToothDrawing({ tooth, t, className = '' }) {
  const { shape, upper, width } = toothInfo(tooth)
  const s = SHAPES[shape === 'molar' && !upper ? 'lowerMolar' : shape]
  const gone = isMissing(t)
  const only = { pontic: 'crown', denture: 'crown', implant: 'all' }[t.restoration]
  const ghost = (gone && !only) || t.condition === 'unerupted'
  const work = ['crown', 'abutment', 'pontic', 'implant', 'denture'].includes(t.restoration)
  const edge = work ? '#4A7BCB' : '#BFAE8E'
  return (
    <svg viewBox="0 0 44 84" className={`overflow-visible ${className}`} aria-hidden="true">
      <g transform={upper ? undefined : 'translate(0 84) scale(1 -1)'} strokeLinejoin="round" strokeLinecap="round">
        <g transform={`translate(${22 - 22 * width} 0) scale(${width} 1)`}>
          {ghost ? (
            <g fill="none" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.1" strokeDasharray="2 3"><path d={s.root} /><path d={s.crown} /></g>
          ) : (
            <>
              {t.restoration === 'implant'
                ? <><path d="M17.5 47V17C17.5 11 26.5 11 26.5 17V47Z" fill="url(#tooth-metal)" stroke="#6B7890" strokeWidth="0.9" /><path d="M16 19.5l12 3M16 26l12 3M16 32.5l12 3M16 39l12 3" stroke="#5E6B84" strokeWidth="1.5" /></>
                : only !== 'crown' && <g fill="url(#tooth-root)" stroke="#C4B18C" strokeWidth="0.9">{s.back && <path d={s.back} />}<path d={s.root} /></g>}
              {t.condition !== 'root_fragment' && (
                <>
                  <path d={s.crown} fill={work ? 'url(#tooth-work)' : 'url(#tooth-enamel)'} stroke={edge} strokeWidth="1" />
                  <path d={s.lines} fill="none" stroke={edge} strokeOpacity="0.6" strokeWidth="0.9" />
                </>
              )}
              {t.root_canal && !gone && s.canals.map((d) => <path key={d} d={d} fill="none" stroke="#2563C9" strokeWidth="2.4" />)}
            </>
          )}
        </g>
        {t.surgery === 'to_extract' && <path d="M8 15l28 56M36 15L8 71" stroke="#DC2F45" strokeWidth="2.6" />}
        {t.bracket && !gone && <g><path d="M-8 61h60" stroke="#8792A8" strokeWidth="1.3" strokeLinecap="butt" /><rect x="16" y="55" width="12" height="12" rx="2.5" fill="url(#tooth-metal)" stroke="#5E6B84" strokeWidth="1" /></g>}
      </g>
    </svg>
  )
}

const AREAS = {
  top: 'M7.27 7.27A18 18 0 0 1 32.73 7.27L25.3 14.7A7.5 7.5 0 0 0 14.7 14.7Z',
  right: 'M32.73 7.27A18 18 0 0 1 32.73 32.73L25.3 25.3A7.5 7.5 0 0 0 25.3 14.7Z',
  bottom: 'M32.73 32.73A18 18 0 0 1 7.27 32.73L14.7 25.3A7.5 7.5 0 0 0 25.3 25.3Z',
  left: 'M7.27 32.73A18 18 0 0 1 7.27 7.27L14.7 14.7A7.5 7.5 0 0 0 14.7 25.3Z',
  center: 'M12.5 20a7.5 7.5 0 1 0 15 0 7.5 7.5 0 1 0-15 0Z',
}
const TEXT = { top: [20, 9.4], bottom: [20, 34.6], left: [7.3, 22], right: [32.7, 22], center: [20, 22] }

/** Pass onPick to make each part a button. */
export function SurfaceRing({ tooth, marks, onPick, className = '' }) {
  const info = toothInfo(tooth)
  const at = { center: 'O', left: info.mesialRight ? 'D' : 'M', right: info.mesialRight ? 'M' : 'D', top: info.upper ? 'B' : 'L', bottom: info.upper ? 'L' : 'B' }
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden={onPick ? undefined : 'true'} role={onPick ? 'group' : undefined} aria-label={onPick ? 'Tooth surfaces' : undefined}>
      {Object.entries(at).map(([pos, s]) => {
        const m = MARKS[marks[s]]
        const pick = onPick && {
          role: 'button', tabIndex: 0, 'aria-label': `${info.surfaces[s]}: ${m ? m.label : 'nothing marked'}`, 'aria-pressed': Boolean(m), onClick: () => onPick(s),
          onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(s) } },
          className: 'surface cursor-pointer outline-none',
        }
        return (
          <g key={pos} {...pick}>
            <path d={AREAS[pos]} fill={m?.color ?? 'var(--surface-empty)'} stroke="var(--surface-line)" strokeWidth={onPick ? 0.5 : 1.2} strokeLinejoin="round" />
            {onPick && <text x={TEXT[pos][0]} y={TEXT[pos][1]} textAnchor="middle" fontSize="5.4" fontWeight="700" fill={m ? '#fff' : 'currentColor'}>{s}</text>}
          </g>
        )
      })}
    </svg>
  )
}
