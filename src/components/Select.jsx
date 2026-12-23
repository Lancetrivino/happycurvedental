import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown } from './Icons'

// Styled single-choice dropdown (replaces a native <select>, whose open list can't be styled).
// Looks like the underline .field-line fields. Keyboard: Enter/Space/arrows open,
// arrows/Home/End move, Enter picks, Escape or Tab closes, typing a letter jumps to it.
export default function Select({ id, value, onChange, options, placeholder = 'Select' }) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const rootRef = useRef(null)
  const listRef = useRef(null)
  const listId = useId()

  const selectedIndex = options.indexOf(value)

  // Close when clicking outside.
  useEffect(() => {
    if (!open) return
    const onDown = (e) => !rootRef.current?.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  // Keep the highlighted option in view.
  useEffect(() => {
    if (open) listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  const openList = () => {
    setActive(selectedIndex >= 0 ? selectedIndex : 0)
    setOpen(true)
  }
  const pick = (i) => {
    onChange(options[i])
    setOpen(false)
  }

  const onKeyDown = (e) => {
    if (!open) {
      if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
        e.preventDefault()
        openList()
      }
      return
    }
    const last = options.length - 1
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, last)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0) }
    else if (e.key === 'End') { e.preventDefault(); setActive(last) }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(active) }
    else if (e.key === 'Escape') { e.preventDefault(); setOpen(false) }
    else if (e.key === 'Tab') setOpen(false)
    else if (e.key.length === 1) {
      const i = options.findIndex((o) => o.toLowerCase().startsWith(e.key.toLowerCase()))
      if (i >= 0) setActive(i)
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        id={id}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
        className={`field-line flex items-center justify-between text-left ${open ? 'border-brand' : ''}`}
      >
        <span className={value ? 'text-navy dark:text-[#F4EFE6]' : 'text-muted/45 dark:text-[#B4BCD0]/45'}>{value || placeholder}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-brand dark:text-sparkle transition-transform duration-300 ease-lux ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-labelledby={id}
          className="absolute left-0 right-0 top-full z-20 mt-2 max-h-72 animate-drop overflow-y-auto rounded-2xl border border-line dark:border-[#26386A] bg-white dark:bg-[#111F42] p-1.5 shadow-[0_20px_44px_rgba(16,43,102,0.14)] dark:shadow-black/30"
        >
          {options.map((o, i) => {
            const selected = o === value
            return (
              <li
                key={o}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={selected}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()} // keep focus on the button
                onClick={() => pick(i)}
                className={`flex cursor-pointer items-center justify-between rounded-xl px-3.5 py-2.5 text-[15px] transition-colors duration-200 ${
                  selected ? 'font-semibold text-navy dark:text-[#F4EFE6]' : 'text-ink dark:text-[#F4EFE6]'
                } ${i === active ? 'bg-ice dark:bg-[#14295A]' : ''}`}
              >
                {o}
                {selected && <Check className="h-4 w-4 text-brand dark:text-sparkle" />}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
