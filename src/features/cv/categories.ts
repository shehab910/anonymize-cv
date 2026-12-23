import type { DetectionCategory } from "@/core/types"

export const categoryLabel: Record<DetectionCategory, string> = {
  name: "Name",
  email: "Email",
  phone: "Phone",
  url: "Link / handle",
  link: "Hyperlink text",
  id: "ID number",
  photo: "Photo",
  custom: "Custom",
}

/** Overlay styles for the preview; kept as full class strings so Tailwind can see them. */
export const categoryOverlay: Record<DetectionCategory, string> = {
  name: "border-violet-500 bg-violet-500/25",
  email: "border-sky-500 bg-sky-500/25",
  phone: "border-emerald-500 bg-emerald-500/25",
  url: "border-amber-500 bg-amber-500/25",
  link: "border-orange-500 bg-orange-500/25",
  id: "border-rose-500 bg-rose-500/25",
  photo: "border-fuchsia-500 bg-fuchsia-500/20",
  custom: "border-slate-500 bg-slate-500/25",
}

export const categorySwatch: Record<DetectionCategory, string> = {
  name: "bg-violet-500",
  email: "bg-sky-500",
  phone: "bg-emerald-500",
  url: "bg-amber-500",
  link: "bg-orange-500",
  id: "bg-rose-500",
  photo: "bg-fuchsia-500",
  custom: "bg-slate-500",
}
