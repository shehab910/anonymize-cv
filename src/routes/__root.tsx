import {
  GithubIcon,
  Linkedin01Icon,
  SecurityLockIcon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import type { QueryClient } from "@tanstack/react-query"
import {
  Link,
  Outlet,
  createRootRouteWithContext,
} from "@tanstack/react-router"

import { ThemeToggle } from "@/components/theme-toggle"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { Toaster } from "@/components/ui/sonner"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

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

function RootLayout() {
  return (
    <TooltipProvider>
      <div className="flex min-h-svh flex-col">
        <header className="border-b">
          <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4">
            <Link
              to="/"
              className="font-heading text-base font-semibold tracking-tight"
            >
              Anonymize CV
            </Link>
            <Badge variant="secondary" className="gap-1">
              <HugeiconsIcon
                icon={SecurityLockIcon}
                strokeWidth={2}
                data-icon="inline-start"
              />
              Files never leave your browser
            </Badge>
            <div className="ml-auto flex items-center gap-1">
              <Tooltip>
                <TooltipTrigger
                  render={
                    <a
                      href={SOURCE_URL}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Source code (AGPL-3.0, no warranty)"
                      className={buttonVariants({
                        variant: "ghost",
                        size: "icon",
                      })}
                    />
                  }
                >
                  <HugeiconsIcon icon={GithubIcon} strokeWidth={2} />
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  Source code · AGPL-3.0, no warranty
                </TooltipContent>
              </Tooltip>
              <ThemeToggle />
            </div>
          </div>
        </header>
        <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 py-6">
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
