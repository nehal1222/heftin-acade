export function unwrapApiData<T>(response: unknown): T {
  if (
    response &&
    typeof response === 'object' &&
    'data' in response &&
    (response as { data?: unknown }).data !== undefined
  ) {
    return (response as { data: T }).data
  }

  return response as T
}

export function extractPagedItems<T>(response: unknown): { total: number; items: T[] } {
  const payload = unwrapApiData<unknown>(response)

  if (Array.isArray(payload)) {
    return { items: payload as T[], total: payload.length }
  }

  if (payload && typeof payload === 'object') {
    const record = payload as { total?: unknown; items?: unknown }
    const items = Array.isArray(record.items) ? (record.items as T[]) : []
    const total = typeof record.total === 'number' ? record.total : items.length
    return { items, total }
  }

  return { items: [], total: 0 }
}
