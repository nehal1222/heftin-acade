import { NavLink } from 'react-router-dom'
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
  const groups = getSidebarGroups(user?.rights ?? [], access).map((group) => ({
    ...group,
    items: includeDashboard
      ? group.items
      : group.items.filter((item) => item.label !== 'Dashboard'),
  })).filter((group) => group.items.length > 0)

  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <div key={group.label} className="space-y-1">
          <p
            className={cn(
              'px-3.5 pb-1.5 text-[11px] font-semibold tracking-wider uppercase',
              tone === 'brand' ? 'text-white/55' : 'text-muted',
            )}
          >
            {group.label}
          </p>
          {group.items.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-control px-3.5 py-2 text-[15px] font-medium transition-colors',
                    tone === 'brand'
                      ? isActive
                        ? 'bg-white/18 text-white shadow-xs'
                        : 'text-white/80 hover:bg-white/10 hover:text-white'
                      : isActive
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : 'text-muted hover:bg-surface hover:text-foreground',
                  )
                }
              >
                <Icon size={17} aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            )
          })}
        </div>
      ))}
    </div>
  )
}