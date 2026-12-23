/**
 * Renders the link-preview image (public/og-image.png, 1200x630) and the
 * Apple touch icon (public/apple-touch-icon.png, 180x180) with Playwright's
 * Chromium, using the app's fonts and dark-theme colors from src/index.css.
 *
 * Run with `pnpm og:image` after changing the name, tagline, logo or palette.
 */
import { readFile } from "node:fs/promises"
import { createRequire } from "node:module"
import { fileURLToPath } from "node:url"
import { chromium } from "@playwright/test"

const TAGLINE =
  "Redact CVs in your browser.<br />Files never leave your device."

// Dark theme tokens from src/index.css.
const BACKGROUND = "oklch(0.153 0.006 107.1)"
const FOREGROUND = "oklch(0.988 0.003 106.5)"
const MUTED_FOREGROUND = "oklch(0.737 0.021 106.9)"
const BORDER = "oklch(1 0 0 / 10%)"

const require = createRequire(import.meta.url)
const publicDir = fileURLToPath(new URL("../public/", import.meta.url))

async function fontFace(family: string, file: string): Promise<string> {
  const data = await readFile(require.resolve(file))
  return `@font-face{font-family:"${family}";font-weight:100 900;src:url(data:font/woff2;base64,${data.toString("base64")}) format("woff2");}`
}

/** The logo from src/components/logo.tsx; `tile` fills the rounded square. */
function logo(
  size: number,
  tile: string,
  bar: string,
  faint: string,
  radius = 7
) {
  return `<svg viewBox="0 0 32 32" width="${String(size)}" height="${String(size)}">
    <rect width="32" height="32" rx="${String(radius)}" fill="${tile}"/>
    <rect x="8" y="10" width="16" height="3" rx="1.5" fill="${bar}"/>
    <rect x="8" y="16" width="10" height="3" rx="1.5" fill="${bar}"/>
    <rect x="8" y="22" width="13" height="3" rx="1.5" fill="${faint}"/>
  </svg>`
}

const fonts =
  (await fontFace(
    "Space Grotesk",
    "@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2"
  )) +
  (await fontFace(
    "Geist",
    "@fontsource-variable/geist/files/geist-latin-wght-normal.woff2"
  ))

// Everything sits in the middle so a square (630x630) crop still shows it all.
const ogHtml = `<!doctype html><html><head><style>${fonts}
  *{margin:0;box-sizing:border-box}
  body{width:1200px;height:630px;background:${BACKGROUND};color:${FOREGROUND};
    display:flex;flex-direction:column;align-items:center;justify-content:center;gap:36px;
    font-family:"Geist",sans-serif;text-align:center;
    background-image:radial-gradient(circle at 50% 42%, oklch(0.286 0.016 107.4) 0, ${BACKGROUND} 62%);}
  .frame{position:absolute;inset:28px;border:2px solid ${BORDER};border-radius:28px}
  h1{font-family:"Space Grotesk",sans-serif;font-weight:600;font-size:86px;letter-spacing:-0.03em;line-height:1}
  p{font-size:34px;line-height:1.35;color:${MUTED_FOREGROUND};font-weight:450}
</style></head><body>
  <div class="frame"></div>
  ${logo(150, FOREGROUND, BACKGROUND, MUTED_FOREGROUND)}
  <h1>Anonymize CV</h1>
  <p>${TAGLINE}</p>
</body></html>`

// Full-bleed: iOS rounds the corners itself.
const touchHtml = `<!doctype html><html><head><style>
  *{margin:0}body{width:180px;height:180px;overflow:hidden}svg{display:block}
</style></head><body>${logo(180, BACKGROUND, FOREGROUND, MUTED_FOREGROUND, 0)}</body></html>`

const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
  await page.setContent(ogHtml)
  await page.evaluate("document.fonts.ready.then(() => true)")
  await page.screenshot({ path: `${publicDir}og-image.png` })

  await page.setViewportSize({ width: 180, height: 180 })
  await page.setContent(touchHtml)
  await page.screenshot({ path: `${publicDir}apple-touch-icon.png` })
} finally {
  await browser.close()
}
console.log("Wrote public/og-image.png and public/apple-touch-icon.png")
