import { SecurityLockIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import type { QueryClient } from "@tanstack/react-query"
import { Link, Outlet, createRootRouteWithContext } from "@tanstack/react-router"

import { ThemeToggle } from "@/components/theme-toggle"
import { Badge } from "@/components/ui/badge"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: RootLayout,
  notFoundComponent: () => <p className="p-8 text-sm text-muted-foreground">Page not found.</p>,
})

const SOURCE_URL = import.meta.env.VITE_SOURCE_URL

function RootLayout() {
  return (
    <TooltipProvider>
      <div className="flex min-h-svh flex-col">
        <header className="border-b">
          <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4">
            <Link to="/" className="font-heading text-base font-semibold tracking-tight">
              Anonymize CV
            </Link>
            <Badge variant="secondary" className="gap-1">
              <HugeiconsIcon icon={SecurityLockIcon} strokeWidth={2} data-icon="inline-start" />
              Files never leave your browser
            </Badge>
            <div className="ml-auto">
              <ThemeToggle />
            </div>
          </div>
        </header>
        <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 py-6">
          <Outlet />
        </main>
        <footer className="border-t py-4 text-center text-xs text-muted-foreground">
          PDF processing by MuPDF (AGPL-3.0), running locally via WebAssembly.
          {SOURCE_URL ? (
            <>
              {" "}
              <a className="underline underline-offset-2" href={SOURCE_URL} target="_blank" rel="noreferrer">
                Source code
              </a>
            </>
          ) : null}
        </footer>
      </div>
      <Toaster richColors position="bottom-right" />
    </TooltipProvider>
  )
}
