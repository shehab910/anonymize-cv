import { useEffect, useState } from "react"

/** An object URL for the blob that is revoked when the blob changes or the component unmounts. */
export function useObjectUrl(blob: Blob | undefined): string | undefined {
  const [current, setCurrent] = useState<{ blob: Blob; url: string }>()
  useEffect(() => {
    if (!blob) return
    const url = URL.createObjectURL(blob)
    // The URL is an external resource tied to this effect's lifetime (created
    // here, revoked in the cleanup), so it has to be stored from the effect.
    // eslint-disable-next-line @eslint-react/set-state-in-effect, react-hooks/set-state-in-effect
    setCurrent({ blob, url })
    return () => {
      URL.revokeObjectURL(url)
    }
  }, [blob])
  // Never hand out a URL that belongs to a previous (already revoked) blob.
  return current !== undefined && current.blob === blob ? current.url : undefined
}
