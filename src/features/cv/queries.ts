import { queryOptions } from "@tanstack/react-query"

import type { RedactionInput } from "@/core/types"
import { pdf } from "@/lib/pdf-client"

import type { CvFile } from "./store"

export const RENDER_SCALE = 2

// Query keys identify PDF bytes by file id (or by the redaction key) instead of
// putting megabytes of bytes into the key.

export function originalPageQuery(file: CvFile, page: number) {
  // eslint-disable-next-line @tanstack/query/exhaustive-deps -- file.id identifies file.bytes
  return queryOptions({
    queryKey: ["page", file.id, "original", page],
    queryFn: async () => new Blob([(await pdf.render(file.bytes, page, RENDER_SCALE)) as Uint8Array<ArrayBuffer>], { type: "image/png" }),
  })
}

/** Redacts with the current choices; the key changes whenever a choice does. */
export function redactedQuery(file: CvFile, input: RedactionInput) {
  // eslint-disable-next-line @tanstack/query/exhaustive-deps -- file.id identifies file.bytes; the listed fields are what the review choices change
  return queryOptions({
    // The whole input: a name edit can change what is removed while the detection ids stay the same.
    queryKey: ["redacted", file.id, input],
    queryFn: () => pdf.redact(file.bytes, input),
  })
}

export function redactedPageQuery(file: CvFile, bytes: Uint8Array | undefined, key: readonly unknown[], page: number) {
  // eslint-disable-next-line @tanstack/query/exhaustive-deps -- `key` (the redacted query's key) identifies `bytes`
  return queryOptions({
    queryKey: ["page", file.id, "redacted", ...key, page],
    queryFn: async () => {
      if (!bytes) throw new Error("Not redacted yet")
      return new Blob([(await pdf.render(bytes, page, RENDER_SCALE)) as Uint8Array<ArrayBuffer>], { type: "image/png" })
    },
    enabled: bytes !== undefined,
  })
}
