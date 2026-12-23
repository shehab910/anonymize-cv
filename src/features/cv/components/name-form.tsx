import { InformationCircleIcon, PencilEdit02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import type { DetectedName } from "@/core/types"

import { setNameOverride } from "../store"

const nameSchema = z.object({
  first: z
    .string()
    .trim()
    .min(1, "Enter the first name to keep")
    .max(40, "That is too long for a first name")
    .regex(/^[\p{L}][\p{L}'’-]*$/u, "One word: letters, - and ' only"),
  others: z.string().trim().max(120, "Too long"),
})

type NameValues = z.infer<typeof nameSchema>

const sourceText: Record<DetectedName["source"], string> = {
  document: "Read from the CV header.",
  filename: "Guessed from the file name. Please check.",
  email: "Guessed from the email address. Please check.",
  manual: "Set by you.",
  none: "No name found. Please enter it.",
}

interface NameProps {
  fileId: string
  name: DetectedName
  overridden: boolean
}

/** One line: the kept first name and the removed names struck through. Clicking it opens the form. */
export function NameEditor({ fileId, name, overridden }: NameProps) {
  const [open, setOpen] = useState(false)
  const removed = name.others.join(" ")
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        data-testid="name-summary"
        aria-label={`Edit name: ${[name.first, removed].filter(Boolean).join(" ") || "none"}`}
        className="-mx-2 flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring/50 data-popup-open:bg-accent data-popup-open:text-accent-foreground"
      >
        <span className="font-medium">Name:</span>
        <span className="min-w-0 flex-1 truncate">
          {name.first || <span className="text-muted-foreground">none</span>}
          {removed ? <s className="ml-1 text-muted-foreground">{removed}</s> : null}
        </span>
        <HugeiconsIcon icon={PencilEdit02Icon} strokeWidth={2} className="size-3.5 shrink-0 text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent side="left" align="start" className="w-80">
        <PopoverHeader>
          <PopoverTitle>Name</PopoverTitle>
        </PopoverHeader>
        <NameForm
          fileId={fileId}
          name={name}
          overridden={overridden}
          onDone={() => {
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}

function InfoTip({ label, children }: { label: string; children: string }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={<Button type="button" variant="ghost" size="icon-xs" aria-label={`About ${label}`} className="text-muted-foreground" />}
      >
        <HugeiconsIcon icon={InformationCircleIcon} strokeWidth={2} />
      </TooltipTrigger>
      <TooltipContent className="max-w-64">{children}</TooltipContent>
    </Tooltip>
  )
}

function NameForm({ fileId, name, overridden, onDone }: NameProps & { onDone?: () => void }) {
  const form = useForm<NameValues>({
    resolver: zodResolver(nameSchema),
    values: { first: name.first, others: name.others.join(" ") },
  })
  const { errors, isDirty } = form.formState

  return (
    <form
      noValidate
      onSubmit={(e) => {
        void form.handleSubmit((v) => {
          setNameOverride(fileId, { first: v.first, others: v.others.split(/\s+/u).filter(Boolean) })
          onDone?.()
        })(e)
      }}
    >
      <FieldGroup className="gap-3">
        <Field data-invalid={errors.first !== undefined}>
          <div className="flex items-center gap-1">
            <FieldLabel htmlFor="first-name">First name (kept)</FieldLabel>
            <InfoTip label="first name">
              The only part of the name that stays. It is kept in the CV and used in the new file name.
            </InfoTip>
          </div>
          <Input id="first-name" aria-invalid={errors.first !== undefined} {...form.register("first")} />
          <FieldError errors={[errors.first]} />
        </Field>
        <Field data-invalid={errors.others !== undefined}>
          <div className="flex items-center gap-1">
            <FieldLabel htmlFor="other-names">Family name</FieldLabel>
            <InfoTip label="family name">
              Everything after the first name. The full name is removed wherever it appears, and the last word is also removed on its own, in any capitals and with or without Al- or El- (Al-Johni, El Johni, Johni).
            </InfoTip>
          </div>
          <Input id="other-names" aria-invalid={errors.others !== undefined} {...form.register("others")} />
          <FieldDescription>{sourceText[name.source]}</FieldDescription>
          <FieldError errors={[errors.others]} />
        </Field>
        <div className="flex gap-2">
          <Button type="submit" variant="outline" disabled={!isDirty}>
            Apply name
          </Button>
          {overridden ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setNameOverride(fileId, null)
                onDone?.()
              }}
            >
              Use detected name
            </Button>
          ) : null}
        </div>
      </FieldGroup>
    </form>
  )
}
