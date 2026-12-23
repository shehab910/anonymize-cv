import { useState } from "react"

import { Input } from "@/components/ui/input"
import { renameProject } from "@/features/cv/store"

/** The project's name as an editable heading: saved on Enter or when focus leaves. */
export function ProjectName({ name }: { name: string }) {
  const [draft, setDraft] = useState(name)

  return (
    <form
      className="min-w-0"
      onSubmit={(e) => {
        e.preventDefault()
        e.currentTarget.querySelector("input")?.blur()
      }}
    >
      <Input
        aria-label="Project name"
        value={draft}
        maxLength={80}
        // Sized to the text so the delete button sits right after it; `size` covers browsers
        // without field-sizing.
        size={Math.max(draft.length, 8)}
        onChange={(e) => {
          setDraft(e.target.value)
        }}
        onBlur={() => {
          renameProject(draft)
          setDraft(draft.trim() || name)
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setDraft(name)
            e.currentTarget.blur()
          }
        }}
        className="field-sizing-content size-auto max-w-full min-w-32 border-transparent bg-transparent px-1.5 py-0.5 font-heading text-2xl font-semibold tracking-tight shadow-none hover:border-input md:text-2xl dark:bg-transparent"
      />
    </form>
  )
}
