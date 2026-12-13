import type { RightCode } from '@/types/auth'

export type BlockedView = 'empty' | 'forbidden'

export function getBlockedView({
  isHeftinAdmin,
  rights,
}: {
  isHeftinAdmin: boolean
  rights: readonly RightCode[]
}): BlockedView {
  if (
    !isHeftinAdmin &&
    !rights.some((right) => !right.startsWith('platform.'))
  ) {
    return 'empty'
  }

  return 'forbidden'
}
