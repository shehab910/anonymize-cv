const LEFTOVERS_KEY = "e2e:leftovers"

/**
 * End-to-end tests only: extra leftovers to report, read from localStorage.
 * Synthetic CVs never leave anything behind, so this is how the tests reach the
 * leftover warning. Only builds made with VITE_E2E_HOOKS=1 (Playwright's) have it;
 * in every other build the constant check removes the code.
 */
export function forcedLeftovers(): string[] {
  if (import.meta.env.VITE_E2E_HOOKS !== "1") return []
  try {
    const value = localStorage.getItem(LEFTOVERS_KEY)
    return value ? value.split("|") : []
  } catch {
    return []
  }
}
