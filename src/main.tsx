import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { RouterProvider, createRouter } from "@tanstack/react-router"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { z } from "zod"

import "./index.css"
import { ThemeProvider } from "@/components/theme-provider"
import { routeTree } from "./routeTree.gen"

// The CSP has no 'unsafe-eval'. Without this, zod probes `new Function("")` on first parse,
// which is caught but still reported as a CSP violation.
z.config({ jitless: true })

const queryClient = new QueryClient({
  defaultOptions: {
    // Everything is computed locally from immutable bytes; nothing ever goes stale.
    queries: { staleTime: Infinity, gcTime: 5 * 60_000, retry: false, refetchOnWindowFocus: false },
  },
})

const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: "intent",
  scrollRestoration: true,
})

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}

const root = document.getElementById("root")
if (!root) throw new Error("Missing #root element")

createRoot(root).render(
  <StrictMode>
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
)
