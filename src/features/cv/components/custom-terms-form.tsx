import { Add01Icon, Cancel01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"

import { addCustomTerm, removeCustomTerm } from "../store"

const termSchema = z.object({
  term: z.string().trim().min(2, "Enter at least 2 characters").max(100, "Keep it under 100 characters"),
})

type TermValues = z.infer<typeof termSchema>

export function CustomTermsForm({ fileId, terms }: { fileId: string; terms: string[] }) {
  const form = useForm<TermValues>({ resolver: zodResolver(termSchema), defaultValues: { term: "" } })
  const error = form.formState.errors.term

  return (
    <div className="flex flex-col gap-3">
      <form
        noValidate
        onSubmit={(e) => {
          void form.handleSubmit((v) => {
            addCustomTerm(fileId, v.term)
            form.reset()
          })(e)
        }}
      >
        <Field data-invalid={error !== undefined}>
          <FieldLabel htmlFor="custom-term">Remove other text</FieldLabel>
          <InputGroup>
            <InputGroupInput
              id="custom-term"
              placeholder="e.g. a street address"
              aria-invalid={error !== undefined}
              {...form.register("term")}
            />
            <InputGroupAddon align="inline-end">
              <InputGroupButton type="submit" aria-label="Add">
                <HugeiconsIcon icon={Add01Icon} strokeWidth={2} />
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
          {error ? (
            <FieldError errors={[error]} />
          ) : (
            <FieldDescription>Every occurrence in the CV is removed. Not case sensitive.</FieldDescription>
          )}
        </Field>
      </form>
      {terms.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5">
          {terms.map((t) => (
            <li key={t}>
              <Badge variant="secondary" className="gap-1 pr-0.5">
                {t}
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Stop removing ${t}`}
                  onClick={() => {
                    removeCustomTerm(fileId, t)
                  }}
                >
                  <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} />
                </Button>
              </Badge>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
