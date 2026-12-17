export type NotificationCategory =
  | 'exam'
  | 'material'
  | 'attendance'
  | 'access'
  | 'system'
  | 'general'

export interface NotificationListParams {
  page?: number
  page_size?: number
  limit?: number
  offset?: number
  unread_only?: boolean
  is_read?: boolean
  category?: string
}

export interface NotificationRecord {
  id: string
  title: string
  message: string
  category: NotificationCategory
  isRead: boolean
  createdAt: string
  readAt: string | null
  actionUrl: string | null
}

export interface NotificationPage {
  total: number
  unreadCount: number
  page: number
  pageSize: number
  items: NotificationRecord[]
}