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
  const { access, rightsSet } = useAuth()
  const groups = getSidebarGroups(Array.from(rightsSet), access).map((group) => ({
    ...group,
    items: includeDashboard
      ? group.items
      : group.items.filter((item) => item.label !== 'Dashboard'),
  })).filter((group) => group.items.length > 0)

  return (
    <div className="space-y-1.5">
      {groups.map((group) => (
        <div key={group.label} className="space-y-0.5">
          <p
            className={cn(
              'px-2 pt-1 pb-0.5 text-[10px] font-semibold tracking-wider uppercase',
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
                    'flex items-center gap-2 rounded-control px-2 py-1 text-[13px] font-medium leading-tight transition-colors',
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
                <Icon size={14} aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            )
          })}
        </div>
      ))}
    </div>
  )
}