// Original tooth drawings (SVG) and the five-part surface box used on dental charts.
import { isMissing, MARKS, toothInfo } from './teeth'

// Drawn as upper teeth (roots up); lower teeth are flipped.
const SHAPES = {
  molar: {
    root: 'M6 48C5 31 6 14 11 5c4 5 5 18 6.5 30C18 23 20 9 22 7c2 2 4 16 4.5 28C28 23 29 10 33 5c5 9 6 26 5 43z',
    crown: 'M5.5 46C2 56 3 70 9 77c5 4 9-1 13 1 4-2 8 3 13-1 6-7 7-21 3.5-31C30 42 14 42 5.5 46z',
    canals: ['M11.5 13C12 28 14 40 18 50', 'M32.5 13C32 28 30 40 26 50'],
  },
  lowerMolar: {
    root: 'M7 48C6 31 7 13 13 5c5 6 6 20 9 30 3-10 4-24 9-30 6 8 7 26 6 43z',
    crown: 'M5.5 46C2 56 3 70 9 77c5 4 9-1 13 1 4-2 8 3 13-1 6-7 7-21 3.5-31C30 42 14 42 5.5 46z',
    canals: ['M13 13C13 28 15 40 18 50', 'M31 13C31 28 29 40 26 50'],
  },
  premolar: { root: 'M11.5 48C11 29 15 11 22 4c7 7 11 25 10.5 44z', crown: 'M10.5 46C7 56 8 69 14 76c4 3 5-1 8-1s4 4 8 1c6-7 7-20 3.5-30-7-3-16-3-23 0z', canals: ['M22 12v40'] },
  canine: { root: 'M12.5 48C12 27 16 8 22 1c6 7 10 26 9.5 47z', crown: 'M11.5 46C8 57 11 69 22 81c11-12 14-24 10.5-35-6-3-15-3-21 0z', canals: ['M22 9v45'] },
  incisor: { root: 'M13.5 48C13 29 17 13 22 6c5 7 9 23 8.5 42z', crown: 'M12 46C9.5 57 9.5 70 11.5 77.5c6 3 15 3 21 0C34.5 70 34.5 57 32 46c-6-3-14-3-20 0z', canals: ['M22 14v38'] },
}

export function ToothDrawing({ tooth, t, className = '' }) {
  const { shape, upper } = toothInfo(tooth)
  const s = SHAPES[shape === 'molar' && !upper ? 'lowerMolar' : shape]
  const gone = isMissing(t)
  const only = { pontic: 'crown', denture: 'crown', implant: 'all' }[t.restoration]
  const ghost = (gone && !only) || t.condition === 'unerupted'
  const work = ['crown', 'abutment', 'pontic', 'implant', 'denture'].includes(t.restoration)
  const enamel = work ? '#A9C6F5' : '#FFFDF6'
  const edge = work ? '#2563C9' : '#B8A88A'
  return (
    <svg viewBox="0 0 44 84" className={className} aria-hidden="true">
      <g transform={upper ? undefined : 'translate(0 84) scale(1 -1)'}>
        {ghost ? (
          <g fill="none" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.5" strokeDasharray="3 3"><path d={s.root} /><path d={s.crown} /></g>
        ) : (
          <>
            {t.restoration === 'implant'
              ? <g stroke="#53617C" strokeWidth="2.5" strokeLinecap="round"><path d="M22 10v38" strokeWidth="7" stroke="#A7B1C4" /><path d="M17 17l10 3M17 25l10 3M17 33l10 3M17 41l10 3" /></g>
              : only !== 'crown' && <path d={s.root} fill="#F0E2C4" stroke="#B8A88A" strokeWidth="1.3" />}
            {t.condition !== 'root_fragment' && <path d={s.crown} fill={enamel} stroke={edge} strokeWidth={work ? 2 : 1.3} />}
            {t.root_canal && !gone && s.canals.map((d) => <path key={d} d={d} fill="none" stroke="#2563C9" strokeWidth="3" strokeLinecap="round" />)}
          </>
        )}
        {t.condition === 'to_extract' && <path d="M7 14l30 58M37 14L7 72" stroke="#DC2F45" strokeWidth="3.5" strokeLinecap="round" />}
        {t.bracket && !gone && <g><path d="M0 60h44" stroke="#8792A8" strokeWidth="2" /><rect x="15" y="53.5" width="14" height="13" rx="2.5" fill="#D5DBE6" stroke="#53617C" strokeWidth="1.5" /></g>}
      </g>
    </svg>
  )
}

const AREAS = { top: '1,1 39,1 28,12 12,12', bottom: '1,39 39,39 28,28 12,28', left: '1,1 12,12 12,28 1,39', right: '39,1 28,12 28,28 39,39', center: '12,12 28,12 28,28 12,28' }
const TEXT = { top: [20, 9], bottom: [20, 36.5], left: [6.5, 22.5], right: [33.5, 22.5], center: [20, 22.5] }

/** Pass onPick to make each part a button. */
export function SurfaceBox({ tooth, marks, onPick, className = '' }) {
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
            <polygon points={AREAS[pos]} fill={m?.color ?? 'var(--surface-empty)'} stroke="var(--surface-line)" strokeWidth={onPick ? 0.6 : 1.4} strokeLinejoin="round" />
            {onPick && <text x={TEXT[pos][0]} y={TEXT[pos][1]} textAnchor="middle" fontSize="6" fontWeight="700" fill={m ? '#fff' : 'currentColor'}>{s}</text>}
          </g>
        )
      })}
    </svg>
  )
}
