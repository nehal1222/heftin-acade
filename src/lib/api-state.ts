export type ApiStateKind = 'loading' | 'empty' | 'error' | 'forbidden' | 'notFound'

type ErrorResponse = {
  status?: unknown
  data?: unknown
}

function getErrorResponse(error: unknown): ErrorResponse | undefined {
  if (typeof error !== 'object' || error === null) return undefined

  const response = (error as { response?: unknown }).response
  if (typeof response !== 'object' || response === null) return undefined

  return response as ErrorResponse
}

export function getApiStatus(error: unknown): number | undefined {
  const status = getErrorResponse(error)?.status
  return typeof status === 'number' ? status : undefined
}

export function getApiErrorCode(error: unknown): string | undefined {
  const data = getErrorResponse(error)?.data
  if (typeof data !== 'object' || data === null) return undefined

  const body = data as Record<string, unknown>
  if (typeof body.code === 'string') return body.code

  const detail = body.detail
  if (typeof detail === 'object' && detail !== null) {
    const detailCode = (detail as Record<string, unknown>).code
    if (typeof detailCode === 'string') return detailCode
  }

  return undefined
}

export function getApiState(error: unknown): Exclude<ApiStateKind, 'loading' | 'empty'> {
  const status = getApiStatus(error)

  const code = getApiErrorCode(error)
  if (code === 'password_change_required') return 'error'
  if (status === 403 || code === 'right_denied') {
    return 'forbidden'
  }

  if (status === 404) return 'notFound'

  return 'error'
}
