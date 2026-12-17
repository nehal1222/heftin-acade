import api from '@/lib/axios'
import { extractPagedItems, unwrapApiData } from '@/lib/api-response'
import { getAccessToken } from '@/lib/storage'
import { developmentAuthService } from '@/services/development-auth.service'
import type {
  NotificationCategory,
  NotificationListParams,
  NotificationPage,
  NotificationRecord,
} from '@/types/notification'

const DEV_NOTIFICATIONS_KEY = 'heftin_notifications_v1'

function isDevSession(): boolean {
  return (
    typeof window !== 'undefined' &&
    developmentAuthService.shouldUseLocalStore(getAccessToken())
  )
}

const DEFAULT_DEV_NOTIFICATIONS: NotificationRecord[] = [
  {
    id: 'notif-101',
    title: 'New Prelims Mock Published',
    message: 'GS Paper I Full-Length Mock Test is now open for scheduled attempts.',
    category: 'exam',
    isRead: false,
    createdAt: '15 mins ago',
    readAt: null,
    actionUrl: '/exams',
  },
  {
    id: 'notif-102',
    title: 'PYQ Archive Updated',
    message: 'Previous Year Questions from UPSC & JEE papers are available in PYQ Archive.',
    category: 'material',
    isRead: false,
    createdAt: '2 hours ago',
    readAt: null,
    actionUrl: '/pyqs',
  },
  {
    id: 'notif-103',
    title: 'Attendance Register Synced',
    message: 'Recent cohort attendance sessions have been recorded and updated.',
    category: 'attendance',
    isRead: true,
    createdAt: 'Yesterday',
    readAt: 'Yesterday',
    actionUrl: '/settings',
  },
]

function readDevNotifications(): NotificationRecord[] {
  try {
    const raw = localStorage.getItem(DEV_NOTIFICATIONS_KEY)
    if (!raw) return DEFAULT_DEV_NOTIFICATIONS
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as NotificationRecord[]) : DEFAULT_DEV_NOTIFICATIONS
  } catch {
    return DEFAULT_DEV_NOTIFICATIONS
  }
}

function writeDevNotifications(items: NotificationRecord[]) {
  try {
    localStorage.setItem(DEV_NOTIFICATIONS_KEY, JSON.stringify(items))
  } catch {
    // Ignore storage quota errors
  }
}

function normalizeCategory(raw: unknown): NotificationCategory {
  if (typeof raw !== 'string') return 'general'
  const lower = raw.trim().toLowerCase()
  if (lower.includes('exam') || lower.includes('test') || lower.includes('quiz')) return 'exam'
  if (lower.includes('material') || lower.includes('pyq') || lower.includes('study')) return 'material'
  if (lower.includes('attendance')) return 'attendance'
  if (lower.includes('access') || lower.includes('role') || lower.includes('batch')) return 'access'
  if (lower.includes('system') || lower.includes('security')) return 'system'
  return 'general'
}

function formatDateLabel(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) return 'Just now'
  const parsed = Date.parse(value)
  if (Number.isFinite(parsed) && /^\d{4}-\d{2}-\d{2}/.test(value.trim())) {
    return new Date(parsed).toLocaleString()
  }
  return value.trim()
}

export function normalizeNotificationRecord(raw: unknown, index = 0): NotificationRecord | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const id =
    (typeof r.id === 'string' && r.id) ||
    (typeof r.notification_id === 'string' && r.notification_id) ||
    `notif-${index}`

  const title =
    (typeof r.title === 'string' && r.title.trim()) ||
    (typeof r.subject === 'string' && r.subject.trim()) ||
    (typeof r.event === 'string' && r.event.trim()) ||
    'Notification'

  const message =
    (typeof r.message === 'string' && r.message.trim()) ||
    (typeof r.body === 'string' && r.body.trim()) ||
    (typeof r.description === 'string' && r.description.trim()) ||
    (typeof r.detail === 'string' && r.detail.trim()) ||
    ''

  const readAt =
    typeof r.read_at === 'string' && r.read_at.trim()
      ? r.read_at.trim()
      : typeof r.readAt === 'string' && r.readAt.trim()
        ? r.readAt.trim()
        : null

  const isRead = Boolean(r.is_read ?? r.isRead ?? r.read ?? readAt)
  const actionUrlRaw = r.action_url ?? r.actionUrl ?? r.link ?? r.url
  const actionUrl = typeof actionUrlRaw === 'string' && actionUrlRaw.trim() ? actionUrlRaw.trim() : null

  return {
    id,
    title,
    message,
    category: normalizeCategory(r.category ?? r.type ?? r.event_type),
    isRead,
    createdAt: formatDateLabel(r.created_at ?? r.createdAt ?? r.timestamp),
    readAt,
    actionUrl,
  }
}

function sanitizeParams(params?: NotificationListParams): Record<string, unknown> | undefined {
  if (!params) return undefined
  const clean: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '' || value === 'all') continue
    clean[key] = value
  }
  return Object.keys(clean).length > 0 ? clean : undefined
}

export const notificationService = {
  async listNotificationsPage(params?: NotificationListParams): Promise<NotificationPage> {
    const requestedPage = Math.max(1, params?.page ?? 1)
    const requestedPageSize = Math.max(1, params?.page_size ?? params?.limit ?? 20)

    if (isDevSession()) {
      const all = readDevNotifications()
      const unreadCount = all.filter((item) => !item.isRead).length
      let filtered = [...all]
      if (params?.unread_only || params?.is_read === false) filtered = filtered.filter((item) => !item.isRead)
      else if (params?.is_read === true) filtered = filtered.filter((item) => item.isRead)
      if (params?.category && params.category !== 'all') filtered = filtered.filter((item) => item.category === params.category)
      const start = (requestedPage - 1) * requestedPageSize
      return { total: filtered.length, unreadCount, page: requestedPage, pageSize: requestedPageSize, items: filtered.slice(start, start + requestedPageSize) }
    }

    const { data } = await api.get<unknown>('/notifications/', { params: sanitizeParams(params) })
    const unwrapped = unwrapApiData<unknown>(data)
    let rawList: unknown[] = []
    let total = 0
    let unreadCount: number | undefined
    let page = requestedPage
    let pageSize = requestedPageSize

    if (Array.isArray(unwrapped)) {
      rawList = unwrapped
      total = unwrapped.length
    } else if (unwrapped && typeof unwrapped === 'object') {
      const obj = unwrapped as Record<string, unknown>
      if (Array.isArray(obj.notifications)) rawList = obj.notifications
      else if (Array.isArray(obj.items)) rawList = obj.items
      else if (Array.isArray(obj.results)) rawList = obj.results
      else rawList = extractPagedItems<unknown>(data).items

      total = typeof obj.total === 'number' ? obj.total : typeof obj.count === 'number' ? obj.count : rawList.length
      if (typeof obj.unread_count === 'number') unreadCount = obj.unread_count
      else if (typeof obj.unreadCount === 'number') unreadCount = obj.unreadCount
      if (typeof obj.page === 'number' && obj.page > 0) page = obj.page
      if (typeof obj.page_size === 'number' && obj.page_size > 0) pageSize = obj.page_size
      else if (typeof obj.limit === 'number' && obj.limit > 0) pageSize = obj.limit
    }

    const items = rawList
      .map((item, idx) => normalizeNotificationRecord(item, idx))
      .filter((item): item is NotificationRecord => item !== null)

    return { total, unreadCount: unreadCount ?? items.filter((item) => !item.isRead).length, page, pageSize, items }
  },

  async listNotifications(params?: NotificationListParams): Promise<NotificationRecord[]> {
    const res = await notificationService.listNotificationsPage(params)
    return res.items
  },

  async markRead(notificationId: string): Promise<NotificationRecord | null> {
    if (isDevSession()) {
      const now = new Date().toLocaleTimeString()
      let updatedItem: NotificationRecord | null = null
      const next = readDevNotifications().map((item) => {
        if (item.id !== notificationId) return item
        updatedItem = { ...item, isRead: true, readAt: item.readAt ?? now }
        return updatedItem
      })
      writeDevNotifications(next)
      return updatedItem
    }
    const { data } = await api.patch<unknown>(`/notifications/${encodeURIComponent(notificationId)}/read`)
    return normalizeNotificationRecord(unwrapApiData<unknown>(data))
  },

  async markAllRead(): Promise<void> {
    if (isDevSession()) {
      const now = new Date().toLocaleTimeString()
      const next = readDevNotifications().map((item) => (item.isRead ? item : { ...item, isRead: true, readAt: item.readAt ?? now }))
      writeDevNotifications(next)
      return
    }
    await api.patch('/notifications/read-all')
  },
}