import { useEffect, useState } from "react"
import { TypeAnimation } from "react-type-animation"
import { useTranslation } from "react-i18next"

export default function TypingHeadline({ prefix, phrases = [], sequence }) {
  const [reduceMotion, setReduceMotion] = useState(false)
  const { i18n } = useTranslation()

  useEffect(() => {
    if (typeof window.matchMedia !== "function") {
      setReduceMotion(false)
      return undefined
    }
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    const update = () => setReduceMotion(media.matches)
    update()
    media.addEventListener?.("change", update)
    return () => media.removeEventListener?.("change", update)
  }, [])

  const fallback = phrases[0] || ""
  const typedSequence = sequence || phrases.flatMap((phrase) => [phrase, 1800])
  const instant = i18n.resolvedLanguage === "kn" || reduceMotion

  return (
    <span className="typing-headline">
      {prefix && <span>{prefix} </span>}
      {instant ? <span>{fallback}</span> : (
        <TypeAnimation
          sequence={typedSequence}
          speed={45}
          deletionSpeed={55}
          repeat={Infinity}
          cursor
          aria-label={`${prefix} ${phrases.join(", ")}`}
        />
      )}
    </span>
  )
}
