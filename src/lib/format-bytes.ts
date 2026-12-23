const UNITS = ["B", "KB", "MB", "GB", "TB"]

/** "340 B", "12 KB", "1.2 MB": decimal units (as browsers and macOS show them), one decimal place below 10. */
export function formatBytes(bytes: number): string {
  let value = Number.isFinite(bytes) && bytes > 0 ? bytes : 0
  let unit = 0
  // 999.6 KB would round to "1000 KB", so step up a unit before that.
  while (value >= 999.5 && unit < UNITS.length - 1) {
    value /= 1000
    unit += 1
  }
  const digits = unit > 0 && value < 9.95 ? 1 : 0
  return `${value.toFixed(digits).replace(/\.0$/, "")} ${UNITS[unit] ?? "B"}`
}
