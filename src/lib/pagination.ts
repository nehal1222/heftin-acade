export async function listAll<T>(
  fetchPage: (skip: number, limit: number) => Promise<{ total: number; items: T[] }>,
  pageSize = 100,
): Promise<T[]> {
  const items: T[] = []
  const seenPages = new Set<string>()
  let skip = 0
  while (items.length < Number.MAX_SAFE_INTEGER) {
    const page = await fetchPage(skip, pageSize)
    if (!page.items.length) break
    const pageKey = JSON.stringify(page.items)
    if (seenPages.has(pageKey)) break
    seenPages.add(pageKey)
    items.push(...page.items)
    if (items.length >= page.total || page.items.length < pageSize) break
    skip += page.items.length
  }
  return items
}
