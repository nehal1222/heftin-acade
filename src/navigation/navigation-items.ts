import {
  Activity,
  BookMarked,
  BarChart3,
  BookOpen,
  Building2,
  ClipboardList,
  FileCheck2,
  Gauge,
  HelpCircle,
  Inbox,
  KeyRound,
  Layers3,
  LayoutDashboard,
  Package,
  PlusCircle,
  ShieldCheck,
  UserCircle,
  UserCog,
  Users,
} from 'lucide-react'
import { ACADEMY_ROUTES } from '../lib/academy-routes.ts'
import { ROUTES } from '../lib/constants.ts'
import { RIGHTS } from '../lib/rights.ts'
import type { AuthAccess, RightCode } from '../types/auth.ts'

export type NavItem = {
  label: string
  to: string
  icon: typeof LayoutDashboard
  requiredRight?: RightCode
  requiredRights?: readonly RightCode[]
  anyOfRights?: readonly RightCode[]
  extraAdminOnly?: boolean
  platformAdminOnly?: boolean
}

export type NavGroup = {
  label: string
  items: NavItem[]
}

export const DASHBOARD_NAV_ITEM: NavItem = {
  label: 'Dashboard',
  to: ROUTES.DASHBOARD,
  icon: LayoutDashboard,
}

const NAV_ITEMS: NavItem[] = [
  {
    label: 'Users',
    to: ROUTES.USERS,
    icon: Users,
    requiredRight: RIGHTS.USERS_VIEW,
  },
  {
    label: 'Roles & rights',
    to: ROUTES.ROLES,
    icon: KeyRound,
    requiredRight: RIGHTS.ROLES_VIEW,
  },
  {
    label: 'Departments',
    to: ROUTES.DEPARTMENTS,
    icon: Building2,
    requiredRight: RIGHTS.DEPARTMENTS_VIEW,
  },
  {
    label: 'Batches',
    to: ROUTES.BATCHES,
    icon: Layers3,
    requiredRight: RIGHTS.BATCHES_VIEW,
  },
  {
    label: 'Custom Modules',
    to: ROUTES.CUSTOM_MODULES,
    icon: Package,
    requiredRight: RIGHTS.CUSTOM_MODULES_VIEW,
  },
  {
    label: 'Module catalog',
    to: ROUTES.CATALOG,
    icon: BookOpen,
    anyOfRights: [
      RIGHTS.ROLES_VIEW,
      RIGHTS.CUSTOM_MODULES_VIEW,
      RIGHTS.PLATFORM_CATALOG_VIEW,
    ],
  },
  {
    label: 'Provision Staff',
    to: ROUTES.EXTRA_ADMIN,
    icon: ShieldCheck,
    extraAdminOnly: true,
  },
  {
    label: 'Platform',
    to: ROUTES.PLATFORM,
    icon: Building2,
    requiredRights: [
      RIGHTS.PLATFORM_ORGS_VIEW,
      RIGHTS.PLATFORM_CEILINGS_EDIT,
    ],
    platformAdminOnly: true,
  },
  {
    label: 'Leads',
    to: ROUTES.LEADS,
    icon: Inbox,
    requiredRight: RIGHTS.PLATFORM_LEADS_VIEW,
    platformAdminOnly: true,
  },
]

export function getVisibleNavItems(
  rights: readonly RightCode[],
  access: AuthAccess,
): NavItem[] {
  const hasRight = (right: RightCode) => rights.includes(right)

  const hasAllRights = (required: readonly RightCode[]) =>
    required.every(hasRight)

  const canAccessExtraAdmin = access.heftin_admin
    ? hasAllRights([
        RIGHTS.PLATFORM_ORGS_VIEW,
        RIGHTS.PLATFORM_ROLES_EDIT,
        RIGHTS.PLATFORM_USERS_EDIT,
        RIGHTS.PLATFORM_ROLES_ASSIGN,
      ])
    : access.org_admin &&
      hasAllRights([
        RIGHTS.ROLES_VIEW,
        RIGHTS.ROLES_CREATE,
        RIGHTS.ROLES_EDIT,
        RIGHTS.USERS_CREATE,
        RIGHTS.ROLES_ASSIGN,
      ])

  return NAV_ITEMS.filter((item) => {
    if (item.extraAdminOnly) return canAccessExtraAdmin

    if (item.platformAdminOnly && !access.heftin_admin) return false

    return (
      (!item.requiredRight || hasRight(item.requiredRight)) &&
      (!item.requiredRights || hasAllRights(item.requiredRights)) &&
      (!item.anyOfRights || item.anyOfRights.some(hasRight))
    )
  })
}

export function getSidebarGroups(
  rights: readonly RightCode[],
  access: AuthAccess,
): NavGroup[] {
  const has = (code: RightCode) => rights.includes(code)
  const hasAny = (codes: readonly RightCode[]) => codes.some(has)

  if (access.heftin_admin) {
    const platformItems: NavItem[] = [
      DASHBOARD_NAV_ITEM,

      ...(has(RIGHTS.PLATFORM_ORGS_VIEW)
        ? [
            {
              label: 'Academies',
              to: ROUTES.PLATFORM,
              icon: Building2,
            },
            {
              label: 'Add Academy',
              to: ACADEMY_ROUTES.ADD_ACADEMY,
              icon: PlusCircle,
            },
          ]
        : []),

      ...(has(RIGHTS.PLATFORM_ORGS_VIEW) &&
      hasAny([
        RIGHTS.PLATFORM_ROLES_EDIT,
        RIGHTS.PLATFORM_USERS_EDIT,
      ])
        ? [
            {
              label: 'Academy Access',
              to: ACADEMY_ROUTES.ACADEMY_ACCESS,
              icon: KeyRound,
            },
          ]
        : []),

      ...(hasAny([
        RIGHTS.PLATFORM_CATALOG_VIEW,
        RIGHTS.PLATFORM_CEILINGS_EDIT,
      ])
        ? [
            {
              label: 'Rights Catalog',
              to: ROUTES.CATALOG,
              icon: BookOpen,
            },
          ]
        : []),

      ...(hasAny([
        RIGHTS.PLATFORM_ORGS_VIEW,
        RIGHTS.AUDIT_LOGS_VIEW,
      ])
        ? [
            {
              label: 'Activity Log',
              to: ACADEMY_ROUTES.ACTIVITY,
              icon: Activity,
            },
          ]
        : []),

      ...(has(RIGHTS.PLATFORM_ORGS_VIEW)
        ? [
            {
              label: 'Platform Admins',
              to: ACADEMY_ROUTES.PLATFORM_ADMINS,
              icon: UserCog,
            },
            {
              label: 'Quotas',
              to: ACADEMY_ROUTES.QUOTAS,
              icon: Gauge,
            },
          ]
        : []),

      // Plans navigation
      ...(has(RIGHTS.PLATFORM_PLANS_VIEW)
        ? [
            {
              label: 'Plans',
              to: ACADEMY_ROUTES.PLANS,
              icon: Package,
              requiredRight: RIGHTS.PLATFORM_PLANS_VIEW,
            },
          ]
        : []),

      ...(has(RIGHTS.TESTS_VIEW)
        ? [
            {
              label: 'Exam Operations',
              to: ACADEMY_ROUTES.EXAMS,
              icon: ClipboardList,
            },
          ]
        : []),

      {
        label: 'My profile',
        to: ACADEMY_ROUTES.SETTINGS,
        icon: UserCircle,
      },
    ]

    const operationsItems: NavItem[] = [
      ...(hasAny([
        RIGHTS.TESTS_PUBLISH,
        RIGHTS.MATERIAL_EDIT,
      ])
        ? [
            {
              label: 'Question Bank',
              to: ACADEMY_ROUTES.QUESTION_BANK,
              icon: HelpCircle,
            },
          ]
        : []),

      ...(hasAny([
        RIGHTS.PLATFORM_CEILINGS_EDIT,
        RIGHTS.PLATFORM_MODULE_REQUESTS_REVIEW,
      ])
        ? [
            {
              label: 'Module Requests',
              to: ACADEMY_ROUTES.MODULE_REQUESTS,
              icon: FileCheck2,
            },
          ]
        : []),

      ...(has(RIGHTS.PLATFORM_LEADS_VIEW)
        ? [
            {
              label: 'Leads',
              to: ROUTES.LEADS,
              icon: Inbox,
            },
          ]
        : []),

      ...(hasAny([
        RIGHTS.PLATFORM_ORGS_VIEW,
        RIGHTS.TESTS_VIEW,
      ])
        ? [
            {
              label: 'Analytics',
              to: ACADEMY_ROUTES.ANALYTICS,
              icon: BarChart3,
            },
          ]
        : []),
    ]

    return [
      {
        label: 'Platform',
        items: platformItems,
      },
      {
        label: 'Operations',
        items: operationsItems,
      },
    ].filter((group) => group.items.length > 0)
  }

  if (access.org_admin) {
    const adminItems = getVisibleNavItems(rights, access)

    return [
      {
        label: 'Overview',
        items: [
          DASHBOARD_NAV_ITEM,
          ...(hasAny([
            RIGHTS.TESTS_VIEW,
            RIGHTS.USERS_VIEW,
            RIGHTS.ATTENDANCE_VIEW,
          ])
            ? [
                {
                  label: 'Analytics',
                  to: ACADEMY_ROUTES.ANALYTICS,
                  icon: BarChart3,
                },
              ]
            : []),
        ],
      },
      {
        label: 'Access & Rights',
        items: [
          ...adminItems.filter((i) =>
            new Set<string>([
              ROUTES.USERS,
              ROUTES.ROLES,
              ROUTES.CUSTOM_MODULES,
              ROUTES.EXTRA_ADMIN,
              ROUTES.CATALOG,
            ]).has(i.to),
          ),
          ...(has(RIGHTS.MODULE_REQUESTS_CREATE)
            ? [
                {
                  label: 'Module Requests',
                  to: ACADEMY_ROUTES.MODULE_REQUESTS,
                  icon: FileCheck2,
                },
              ]
            : []),
        ],
      },
      {
        label: 'Academics',
        items: [
          ...(has(RIGHTS.TESTS_VIEW)
            ? [
                {
                  label: 'Exam Operations',
                  to: ACADEMY_ROUTES.EXAMS,
                  icon: ClipboardList,
                },
              ]
            : []),
          ...(hasAny([
            RIGHTS.TESTS_PUBLISH,
            RIGHTS.MATERIAL_EDIT,
          ])
            ? [
                {
                  label: 'Question Bank',
                  to: ACADEMY_ROUTES.QUESTION_BANK,
                  icon: HelpCircle,
                },
              ]
            : []),
          ...adminItems.filter((i) =>
            new Set<string>([
              ROUTES.DEPARTMENTS,
              ROUTES.BATCHES,
            ]).has(i.to),
          ),
        ],
      },
      {
        label: 'System',
        items: [
          ...(has(RIGHTS.AUDIT_LOGS_VIEW)
            ? [
                {
                  label: 'Activity Log',
                  to: ACADEMY_ROUTES.ACTIVITY,
                  icon: Activity,
                },
              ]
            : []),
          {
            label: 'My profile',
            to: ACADEMY_ROUTES.SETTINGS,
            icon: UserCircle,
          },
        ],
      },
    ].filter((group) => group.items.length > 0)
  }

  if (access.student) {
    return [
      {
        label: 'Learning',
        items: [
          DASHBOARD_NAV_ITEM,
          ...(has(RIGHTS.TESTS_VIEW)
            ? [
                {
                  label: 'Exams (Prelims & Mains)',
                  to: ACADEMY_ROUTES.EXAMS,
                  icon: ClipboardList,
                },
              ]
            : []),
          ...(hasAny([
            RIGHTS.TESTS_VIEW,
            RIGHTS.MATERIAL_VIEW,
          ])
            ? [
                {
                  label: 'Analytics',
                  to: ACADEMY_ROUTES.ANALYTICS,
                  icon: BarChart3,
                },
              ]
            : []),
        ],
      },
      {
        label: 'Account',
        items: [
          {
            label: 'My profile',
            to: ACADEMY_ROUTES.SETTINGS,
            icon: UserCircle,
          },
        ],
      },
    ].filter((group) => group.items.length > 0)
  }

  return [
    {
      label: 'Workspace',
      items: [
        DASHBOARD_NAV_ITEM,
        ...(has(RIGHTS.TESTS_VIEW)
          ? [
              {
                label: 'Exam Operations',
                to: ACADEMY_ROUTES.EXAMS,
                icon: ClipboardList,
              },
            ]
          : []),
        ...(hasAny([
          RIGHTS.TESTS_PUBLISH,
          RIGHTS.MATERIAL_EDIT,
        ])
          ? [
              {
                label: 'Question Bank',
                to: ACADEMY_ROUTES.QUESTION_BANK,
                icon: HelpCircle,
              },
            ]
          : []),
        ...(hasAny([
          RIGHTS.TESTS_VIEW,
          RIGHTS.MATERIAL_VIEW,
          RIGHTS.TESTS_PUBLISH,
          RIGHTS.MATERIAL_EDIT,
        ])
          ? [
              {
                label: 'PYQ Archive',
                to: ACADEMY_ROUTES.PYQS,
                icon: BookMarked,
              },
            ]
          : []),
        ...(hasAny([
          RIGHTS.TESTS_VIEW,
          RIGHTS.ATTENDANCE_VIEW,
        ])
          ? [
              {
                label: 'Analytics',
                to: ACADEMY_ROUTES.ANALYTICS,
                icon: BarChart3,
              },
            ]
          : []),
      ],
    },
    {
      label: 'Cohorts',
      items: [
        ...(has(RIGHTS.DEPARTMENTS_VIEW)
          ? [
              {
                label: 'Departments',
                to: ROUTES.DEPARTMENTS,
                icon: Building2,
              },
            ]
          : []),
        ...(has(RIGHTS.BATCHES_VIEW)
          ? [
              {
                label: 'Batches',
                to: ROUTES.BATCHES,
                icon: Layers3,
              },
            ]
          : []),
      ],
    },
    {
      label: 'Account',
      items: [
        {
          label: 'My profile',
          to: ACADEMY_ROUTES.SETTINGS,
          icon: UserCircle,
        },
      ],
    },
  ].filter((group) => group.items.length > 0)
}
