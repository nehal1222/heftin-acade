import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, Check, CheckCheck, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { getErrorMessage } from '@/lib/axios'
import { notificationService } from '@/services/notification.service'
import type { NotificationRecord } from '@/types/notification'

export function NotificationBell() {
  const navigate = useNavigate()
  const containerRef = useRef<HTMLDivElement>(null)

  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState<'all' | 'unread'>('all')
  const [items, setItems] = useState<NotificationRecord[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [markingAll, setMarkingAll] = useState(false)
  const [markingId, setMarkingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const fetchNotifications = useCallback(async (unreadOnly = false) => {
    setLoading(true)
    setError(null)
    try {
      const page = await notificationService.listNotificationsPage({
        page: 1,
        page_size: 20,
        ...(unreadOnly ? { unread_only: true } : {}),
      })
      setItems(page.items)
      setUnreadCount(page.unreadCount)
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load notifications.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void fetchNotifications(false)
  }, [fetchNotifications])

  useEffect(() => {
    if (!open) return
    void fetchNotifications(filter === 'unread')
  }, [open, filter, fetchNotifications])

  useEffect(() => {
    if (!open) return
    function handleOutsideClick(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) setOpen(false)
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  async function handleMarkRead(item: NotificationRecord, shouldNavigate = false) {
    if (!item.isRead) {
      setMarkingId(item.id)
      setError(null)
      try {
        await notificationService.markRead(item.id)
        setItems((prev) =>
          filter === 'unread'
            ? prev.filter((n) => n.id !== item.id)
            : prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)),
        )
        setUnreadCount((count) => Math.max(0, count - 1))
      } catch (err) {
        setError(getErrorMessage(err, 'Failed to mark notification as read.'))
      } finally {
        setMarkingId(null)
      }
    }
    if (shouldNavigate && item.actionUrl) {
      setOpen(false)
      navigate(item.actionUrl)
    }
  }

  async function handleMarkAllRead() {
    if (unreadCount === 0 || markingAll) return
    setMarkingAll(true)
    setError(null)
    try {
      await notificationService.markAllRead()
      setItems((prev) => (filter === 'unread' ? [] : prev.map((n) => ({ ...n, isRead: true }))))
      setUnreadCount(0)
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to mark all notifications as read.'))
    } finally {
      setMarkingAll(false)
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Open notifications"
        aria-expanded={open}
        className="relative flex h-8 w-8 items-center justify-center rounded-md border border-border bg-surface text-foreground-strong transition-colors hover:bg-primary-soft hover:text-primary-dark"
      >
        <Bell size={15} />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold leading-none text-primary-foreground">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 top-10 z-50 w-80 overflow-hidden rounded-lg border border-border bg-card shadow-xl sm:w-96"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-foreground-strong">Notifications</span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold text-primary-dark">
                  {unreadCount} unread
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <Button type="button" size="sm" variant="ghost" onClick={() => void handleMarkAllRead()} disabled={markingAll} className="h-7 px-2 text-[11px]">
                  <CheckCheck size={12} className="mr-1" />
                  {markingAll ? 'Marking...' : 'Mark all read'}
                </Button>
              )}
              <button
                type="button"
                onClick={() => void fetchNotifications(filter === 'unread')}
                disabled={loading}
                aria-label="Refresh notifications"
                className="rounded p-1 text-muted hover:bg-surface hover:text-foreground-strong"
              >
                <RefreshCw size={13} className={loading ? 'animate-spin text-primary' : ''} />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1 border-b border-border bg-surface/60 px-4 py-1.5">
            {(['all', 'unread'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`rounded px-2.5 py-1 text-[11px] font-medium capitalize ${
                  filter === tab ? 'bg-primary text-primary-foreground' : 'text-muted hover:text-foreground'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {error && <div className="border-b border-border bg-rose-50 px-4 py-2 text-[11px] text-rose-700">{error}</div>}

          <div className="max-h-80 divide-y divide-border overflow-y-auto">
            {loading && items.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-muted">Loading notifications...</p>
            ) : items.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-muted">
                {filter === 'unread' ? 'No unread notifications.' : 'No notifications yet.'}
              </p>
            ) : (
              items.map((item) => (
                <div key={item.id} className={`flex items-start gap-3 px-4 py-3 text-xs transition-colors ${item.isRead ? 'bg-card' : 'bg-primary-soft/25'}`}>
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.isRead ? 'bg-transparent' : 'bg-primary'}`} aria-hidden="true" />
                  <div
                    className={`min-w-0 flex-1 space-y-1 ${item.actionUrl ? 'cursor-pointer' : ''}`}
                    onClick={() => { if (item.actionUrl) void handleMarkRead(item, true) }}
                  >
                    <p className="font-semibold text-foreground-strong">{item.title}</p>
                    {item.message && <p className="leading-relaxed text-muted">{item.message}</p>}
                    <p className="text-[11px] text-muted/80">{item.createdAt}</p>
                  </div>
                  {!item.isRead && (
                    <button
                      type="button"
                      onClick={() => void handleMarkRead(item, false)}
                      disabled={markingId === item.id}
                      title="Mark as read"
                      aria-label={`Mark ${item.title} as read`}
                      className="shrink-0 rounded border border-border bg-card p-1 text-muted hover:border-primary/40 hover:text-primary"
                    >
                      <Check size={12} />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}