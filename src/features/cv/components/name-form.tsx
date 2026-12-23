import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import type { DetectedName } from "@/core/types"

import { setNameOverride } from "../store"

export const nameSchema = z.object({
  first: z
    .string()
    .trim()
    .min(1, "Enter the first name to keep")
    .max(40, "That is too long for a first name")
    .regex(/^[\p{L}][\p{L}'’\-]*$/u, "One word: letters, - and ' only"),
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

export function NameForm({ fileId, name, overridden }: { fileId: string; name: DetectedName; overridden: boolean }) {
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
        })(e)
      }}
    >
      <FieldGroup className="gap-3">
        <Field data-invalid={errors.first !== undefined}>
          <FieldLabel htmlFor="first-name">First name (kept)</FieldLabel>
          <Input id="first-name" aria-invalid={errors.first !== undefined} {...form.register("first")} />
          <FieldError errors={[errors.first]} />
        </Field>
        <Field data-invalid={errors.others !== undefined}>
          <FieldLabel htmlFor="other-names">Other names (removed everywhere)</FieldLabel>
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
