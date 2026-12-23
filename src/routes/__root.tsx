import { GithubIcon, Linkedin01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import type { QueryClient } from "@tanstack/react-query"
import {
  Link,
  Outlet,
  createRootRouteWithContext,
  useRouterState,
} from "@tanstack/react-router"

import { Logo } from "@/components/logo"
import { ThemeToggle } from "@/components/theme-toggle"
import { buttonVariants } from "@/components/ui/button"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()(
  {
    component: RootLayout,
    notFoundComponent: () => (
      <p className="p-8 text-sm text-muted-foreground">Page not found.</p>
    ),
  }
)

// AGPL-3.0 section 13: every user must be offered the source. Forks set VITE_SOURCE_URL to their own repo.
const SOURCE_URL =
  import.meta.env.VITE_SOURCE_URL ?? "https://github.com/shehab910/anonymize-cv"
const AUTHOR_URL = "https://www.linkedin.com/in/shehab910/"

/** Routes that fill the window and scroll inside instead (on wide screens). */
const FIXED_ROUTES = new Set<string>(["/p/$projectId/review/$fileId"])

function RootLayout() {
  const fixed = useRouterState({
    select: (s) => s.matches.some((m) => FIXED_ROUTES.has(m.routeId)),
  })
  return (
    <TooltipProvider>
      <div
        className={cn(
          "flex min-h-svh flex-col",
          fixed && "lg:h-dvh lg:min-h-0 lg:overflow-hidden"
        )}
      >
        <header className="border-b">
          <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4">
            <Link
              to="/"
              className="flex items-center gap-2 font-heading text-base font-semibold tracking-tight"
            >
              <Logo />
              Anonymize CV
            </Link>
            <div className="ml-auto flex items-center gap-1">
              <a
                href={SOURCE_URL}
                target="_blank"
                rel="noreferrer"
                aria-label="Source code on GitHub"
                className={buttonVariants({ variant: "ghost", size: "icon" })}
              >
                <HugeiconsIcon icon={GithubIcon} strokeWidth={2} />
              </a>
              <ThemeToggle />
            </div>
          </div>
        </header>
        <main
          className={cn(
            "mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 py-6",
            fixed && "lg:min-h-0 lg:pb-4"
          )}
        >
          <Outlet />
        </main>
        <footer className="border-t">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 p-4 text-sm text-muted-foreground sm:flex-row">
            <p>
              © 2026 Anonymize CV ·{" "}
              <a
                className="hover:text-foreground hover:underline hover:underline-offset-4"
                href={SOURCE_URL}
                target="_blank"
                rel="noreferrer"
              >
                Open source under AGPL-3.0
              </a>
            </p>
            <p className="flex items-center gap-1.5">
              Developed by
              <a
                className="inline-flex items-center gap-1.5 font-medium text-foreground hover:underline hover:underline-offset-4"
                href={AUTHOR_URL}
                target="_blank"
                rel="noreferrer"
              >
                Shehab Ihab
                <HugeiconsIcon
                  icon={Linkedin01Icon}
                  strokeWidth={2}
                  className="size-4"
                />
              </a>
            </p>
          </div>
        </footer>
      </div>
      <Toaster richColors position="bottom-right" />
    </TooltipProvider>
  )
}
