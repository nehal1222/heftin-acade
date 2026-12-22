import { NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '@/contexts/useAuth'
import { getSidebarGroups } from '@/navigation/navigation-items'
import { cn } from '@/lib/utils'

type AppNavigationProps = {
  includeDashboard?: boolean
  onNavigate?: () => void
  tone?: 'light' | 'brand'
}

export function AppNavigation({
  includeDashboard = true,
  onNavigate,
  tone = 'light',
}: AppNavigationProps) {
  const { access, user } = useAuth()
  const location = useLocation()
  const currentTab = new URLSearchParams(location.search).get('tab')
  const groups = getSidebarGroups(user?.rights ?? [], access).map((group) => ({
    ...group,
    items: includeDashboard
      ? group.items
      : group.items.filter((item) => item.label !== 'Dashboard'),
  })).filter((group) => group.items.length > 0)

  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <div key={group.label} className="space-y-0.5">
          <p
            className={cn(
              'px-3 pb-1 text-[10px] font-semibold tracking-wider uppercase',
              tone === 'brand' ? 'text-white/55' : 'text-muted',
            )}
          >
            {group.label}
          </p>
          {group.items.map((item) => {
            const Icon = item.icon
            const [itemPath, itemQuery] = item.to.split('?')
            const itemTab = itemQuery ? new URLSearchParams(itemQuery).get('tab') : null
            const matchesQueryTab = itemTab
              ? location.pathname === itemPath && currentTab === itemTab
              : location.pathname === itemPath && !currentTab
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onNavigate}
                className={({ isActive }) => {
                  const active = itemQuery || (currentTab && itemPath === '/dashboard')
                    ? matchesQueryTab
                    : isActive
                  return cn(
                    'flex items-center gap-3 rounded-control px-3 py-2 text-body-sm font-medium transition-colors',
                    tone === 'brand'
                      ? active
                        ? 'bg-white/18 text-white shadow-xs'
                        : 'text-white/80 hover:bg-white/10 hover:text-white'
                      : active
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : 'text-muted hover:bg-surface hover:text-foreground',
                  )
                }}
              >
                <Icon size={16} aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            )
          })}
        </div>
      ))}
    </div>
  )
}