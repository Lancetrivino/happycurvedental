// Stand-in for photos the clinic hasn't sent yet. Swap for <img src=... alt=... /> later.
export default function ImagePlaceholder({ label, className = '', tone = 'ice' }) {
  const tones = {
    ice: 'bg-ice dark:bg-[#14295A] text-muted dark:text-[#B4BCD0]',
    teal: 'bg-brand text-sky',
    line: 'bg-line dark:bg-[#26386A] text-muted dark:text-[#B4BCD0]',
  }
  return (
    <div
      role="img"
      aria-label={`${label} (photo coming soon)`}
      className={`flex items-center justify-center overflow-hidden text-center text-[13px] font-medium ${tones[tone]} ${className}`}
    >
      <span className="px-4">{label}</span>
    </div>
  )
}
