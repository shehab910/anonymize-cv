import { useLayoutEffect, useState } from "react"

/**
 * Caps a sticky element's height at the visible space below it, so its bottom stays on screen
 * before the page scrolls far enough for it to stick. Sets `--fit-height` on the element.
 * Returns a callback ref.
 */
export function useViewportFit<T extends HTMLElement>(gap = 16) {
  const [el, setEl] = useState<T | null>(null)
  useLayoutEffect(() => {
    if (!el) return
    let frame = 0
    const update = () => {
      frame = 0
      const top = Math.max(el.getBoundingClientRect().top, 0)
      el.style.setProperty("--fit-height", `${String(Math.max(window.innerHeight - top - gap, 200))}px`)
    }
    const schedule = () => {
      if (frame === 0) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    return () => {
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
      if (frame !== 0) cancelAnimationFrame(frame)
    }
  }, [el, gap])
  return setEl
}
