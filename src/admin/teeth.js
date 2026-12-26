// Tooth numbers (FDI), names and the codes used on Philippine dental charts.
// Red codes need treatment, blue codes are work that's done.

const range = (q, n) => Array.from({ length: n }, (_, i) => `${q}${i + 1}`)
/** Each jaw as seen from the front: the patient's right side is on the left. */
export const CHARTS = {
  adult: [range(1, 8).reverse(), range(2, 8), range(4, 8).reverse(), range(3, 8)],
  child: [range(5, 5).reverse(), range(6, 5), range(8, 5).reverse(), range(7, 5)],
}
export const QUADRANTS = ['Upper right', 'Upper left', 'Lower right', 'Lower left']
export const teethOf = (chart) => CHARTS[chart].flat()

const ADULT = ['', 'central incisor', 'lateral incisor', 'canine', 'first premolar', 'second premolar', 'first molar', 'second molar', 'wisdom tooth']
const CHILD = ['', 'central incisor', 'lateral incisor', 'canine', 'first molar', 'second molar']

export function toothInfo(tooth) {
  const [q, n] = [...tooth].map(Number)
  const child = q > 4
  const upper = [1, 2, 5, 6].includes(q)
  const right = [1, 4, 5, 8].includes(q) // patient's right = left side of the screen
  const front = n <= 3
  const width = n === 1 ? (upper ? 1.08 : 0.78) : n === 2 ? (upper ? 0.88 : 0.84) : n === 8 ? 0.92 : 1 // how wide it's drawn
  return {
    upper, front, child, width,
    mesialRight: right, // the side facing the middle of the mouth
    shape: n <= 2 ? 'incisor' : n === 3 ? 'canine' : child || n > 5 ? 'molar' : 'premolar',
    name: `${upper ? 'Upper' : 'Lower'} ${right ? 'right' : 'left'} ${child ? 'baby ' : ''}${(child ? CHILD : ADULT)[n]}`,
    surfaces: {
      O: front ? 'Biting edge (incisal)' : 'Chewing side (occlusal)',
      M: 'Toward the middle (mesial)',
      D: 'Toward the back (distal)',
      B: front ? 'Lip side (labial)' : 'Cheek side (buccal)',
      L: upper ? 'Palate side (palatal)' : 'Tongue side (lingual)',
    },
  }
}

export const CONDITIONS = {
  present: { code: '✓', label: 'Present' },
  root_fragment: { code: 'Rf', label: 'Root fragment', treat: true },
  impacted: { code: 'Im', label: 'Impacted' },
  unerupted: { code: 'Un', label: 'Not out yet' },
  supernumerary: { code: 'Sp', label: 'Extra tooth' },
  missing_caries: { code: 'M', label: 'Missing, decay' },
  missing_other: { code: 'MO', label: 'Missing, other' },
}
export const SURGERY = {
  to_extract: { code: 'FE', label: 'For extraction', treat: true },
  extracted_caries: { code: 'X', label: 'Extracted, decay' },
  extracted_other: { code: 'XO', label: 'Extracted, other reason' },
}
export const isExtracted = (t) => Boolean(t.surgery?.startsWith('extracted'))
export const isMissing = (t) => isExtracted(t) || t.condition.startsWith('missing')
export const hasSurfaces = (t) => !isExtracted(t) && ['present', 'impacted', 'supernumerary'].includes(t.condition)
export const RESTORATIONS = {
  crown: { code: 'JC', label: 'Crown' },
  abutment: { code: 'Ab', label: 'Bridge support' },
  pontic: { code: 'P', label: 'Bridge tooth', missing: true },
  implant: { code: 'Imp', label: 'Implant', missing: true },
  denture: { code: 'Rm', label: 'Denture', missing: true },
}
export const MARKS = {
  decay: { code: 'D', label: 'Decay', color: '#DC2F45' },
  composite: { code: 'Co', label: 'Composite', color: '#2563C9' },
  amalgam: { code: 'Am', label: 'Amalgam', color: '#53617C' },
  temporary: { code: 'TF', label: 'Temporary', color: '#0E7C86' },
  inlay: { code: 'In', label: 'Inlay', color: '#7446B8' },
  sealant: { code: 'S', label: 'Sealant', color: '#2A8C5A' },
}
const ORDER = 'MODBL'

export const EMPTY = { condition: 'present', surgery: null, restoration: null, marks: {}, root_canal: false, bracket: false, note: '' }
/** Latest state of every tooth. `log` is newest first. */
export function currentTeeth(log) {
  const out = {}
  for (const r of log) out[r.tooth] ??= { ...r, note: r.note ?? '' }
  return out
}
export const sameTooth = (a, b) =>
  ['condition', 'surgery', 'restoration', 'root_canal', 'bracket'].every((k) => (a[k] || null) === (b[k] || null)) && (a.note || '').trim() === (b.note || '').trim()
  && [...ORDER].every((s) => a.marks[s] === b.marks[s])
export const needsTreatment = (t) => Boolean(CONDITIONS[t.condition].treat) || t.surgery === 'to_extract' || Object.values(t.marks).includes('decay')

/** [{ code, treat }] shown under the tooth */
export function codes(t) {
  const out = []
  if (t.condition !== 'present') out.push({ code: CONDITIONS[t.condition].code, treat: CONDITIONS[t.condition].treat, gray: !CONDITIONS[t.condition].treat })
  if (t.surgery) out.push({ code: SURGERY[t.surgery].code, treat: SURGERY[t.surgery].treat, gray: !SURGERY[t.surgery].treat })
  if (t.restoration) out.push({ code: RESTORATIONS[t.restoration].code })
  if (t.root_canal) out.push({ code: 'RCT' })
  for (const [k, m] of Object.entries(MARKS)) {
    const on = [...ORDER].filter((s) => t.marks[s] === k).join('')
    if (on) out.push({ code: `${m.code} ${on}`, treat: k === 'decay' })
  }
  return out
}
/** "Decay (mesial, biting), root canal" */
export function describe(t) {
  const names = { M: 'mesial', O: 'biting', D: 'distal', B: 'outer', L: 'inner' }
  const parts = []
  if (t.condition !== 'present') parts.push(CONDITIONS[t.condition].label)
  if (t.surgery) parts.push(SURGERY[t.surgery].label)
  if (t.restoration) parts.push(RESTORATIONS[t.restoration].label)
  if (t.root_canal) parts.push('Root canal')
  for (const [k, m] of Object.entries(MARKS)) {
    const on = [...ORDER].filter((s) => t.marks[s] === k).map((s) => names[s])
    if (on.length) parts.push(`${m.label} (${on.join(', ')})`)
  }
  if (t.bracket) parts.push('Bracket')
  return parts.join(', ') || 'Present, nothing marked'
}
