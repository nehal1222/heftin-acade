export function shouldResync(
  now: number,
  last: number,
  minMs: number,
  isLoading: boolean,
  hasSession: boolean,
): boolean {
  return hasSession && !isLoading && now - last >= minMs
}
