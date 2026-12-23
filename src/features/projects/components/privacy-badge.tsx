import { SecurityLockIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"

import { Badge } from "@/components/ui/badge"

export function PrivacyBadge() {
  return (
    <Badge variant="secondary">
      <HugeiconsIcon icon={SecurityLockIcon} strokeWidth={2} data-icon="inline-start" />
      Files never leave your browser
    </Badge>
  )
}
