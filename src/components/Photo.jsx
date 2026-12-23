import { useState } from 'react'
import { LogoMark } from './Logo'

// A clinic photo from /public/images. Until the file is added (or if it fails to load),
// it shows a soft branded stand-in with the photo's label, so the layout never breaks.
// To add a photo: save it as public/images/<name>.webp (or .jpg) and pass that path as src.
export default function Photo({ src, alt, label, className = '', ...img }) {
  const [failed, setFailed] = useState(!src)
  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-3 overflow-hidden bg-ice text-center text-[13px] font-medium text-muted dark:bg-[#14295A] dark:text-[#B4BCD0] ${className}`}
      >
        <LogoMark className="h-12 w-12 opacity-80" />
        <span className="px-6">{label || alt}</span>
      </div>
    )
  }
  return <img src={src} alt={alt} onError={() => setFailed(true)} className={`bg-ice object-cover dark:bg-[#14295A] ${className}`} {...img} />
}
