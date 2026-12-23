import { Moon02Icon, Sun03Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { useSyncExternalStore } from "react"

import { useTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

const DARK_QUERY = "(prefers-color-scheme: dark)"

function subscribeToColorScheme(onChange: () => void) {
  const media = window.matchMedia(DARK_QUERY)
  media.addEventListener("change", onChange)
  return () => {
    media.removeEventListener("change", onChange)
  }
}

function prefersDark() {
  return window.matchMedia(DARK_QUERY).matches
}

export function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const systemDark = useSyncExternalStore(subscribeToColorScheme, prefersDark)
  const isDark = theme === "dark" || (theme === "system" && systemDark)
  const label = isDark ? "Switch to light theme" : "Switch to dark theme"
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={label}
            aria-keyshortcuts="D"
            onClick={() => {
              setTheme(isDark ? "light" : "dark")
            }}
          />
        }
      >
        <HugeiconsIcon icon={isDark ? Sun03Icon : Moon02Icon} strokeWidth={2} />
      </TooltipTrigger>
      <TooltipContent>
        {label} <Kbd aria-hidden>D</Kbd>
      </TooltipContent>
    </Tooltip>
  )
}
