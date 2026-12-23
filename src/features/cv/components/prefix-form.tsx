import { zodResolver } from "@hookform/resolvers/zod"
import { useSelector } from "@tanstack/react-store"
import { useEffect } from "react"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { CODE_LENGTH, PREFIX_PATTERN, buildBaseName } from "@/core/naming"

import { cvStore, setPrefix } from "../store"

const prefixSchema = z.object({
  prefix: z
    .string()
    .trim()
    .max(24, "Keep it under 24 characters")
    .refine(
      (v) => v === "" || PREFIX_PATTERN.test(v),
      "Use letters, numbers, - and _ only"
    ),
})

type PrefixValues = z.infer<typeof prefixSchema>

export function PrefixForm() {
  const prefix = useSelector(cvStore, (s) => s.prefix)
  const form = useForm<PrefixValues>({
    resolver: zodResolver(prefixSchema),
    defaultValues: { prefix },
    mode: "onChange",
  })

  useEffect(() => {
    return form.subscribe({
      formState: { values: true },
      callback: ({ values }) => {
        const parsed = prefixSchema.safeParse(values)
        if (parsed.success) setPrefix(parsed.data.prefix)
      },
    })
  }, [form])

  const example = `${buildBaseName(prefix, "Abdulaziz", "7F3K9Q".slice(0, CODE_LENGTH))}.pdf`

  return (
    <form
      className="w-full shrink-0 md:w-72"
      onSubmit={(e) => {
        e.preventDefault()
      }}
    >
      <Controller
        control={form.control}
        name="prefix"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="prefix">
              File name prefix (optional)
            </FieldLabel>
            <Input
              {...field}
              id="prefix"
              placeholder="e.g. TAL"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={fieldState.invalid}
              className="font-mono"
            />
            {fieldState.error ? (
              <FieldError errors={[fieldState.error]} />
            ) : (
              <FieldDescription>
                Files are named like{" "}
                <span className="font-mono break-all text-foreground">
                  {example}
                </span>
              </FieldDescription>
            )}
          </Field>
        )}
      />
    </form>
  )
}
