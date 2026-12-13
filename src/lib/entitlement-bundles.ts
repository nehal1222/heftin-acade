export interface EntitlementBundle {
  id: string
  name: string
  tagline: string
  description: string
  tier: 'starter' | 'growth' | 'enterprise' | 'stem'
  modules: string[]
}

export const ENTITLEMENT_BUNDLES: readonly EntitlementBundle[] = [
  {
    id: 'starter-pack',
    name: 'Starter Academy Pack',
    tagline: 'Core assessments & learner directory',
    description:
      'Essential test engine, study materials, batches, departments, users, and role management for newly onboarded academies.',
    tier: 'starter',
    modules: ['tests', 'material', 'departments', 'batches', 'users', 'roles'],
  },
  {
    id: 'assessment-pro',
    name: 'Assessment Pro Bundle',
    tagline: 'Assessments + STEM subjects + attendance',
    description:
      'Adds core Physics, Chemistry, and Mathematics question banks alongside attendance tracking and module request workflows.',
    tier: 'growth',
    modules: [
      'physics',
      'chemistry',
      'mathematics',
      'tests',
      'material',
      'attendance',
      'departments',
      'batches',
      'users',
      'roles',
      'module_requests',
    ],
  },
  {
    id: 'stem-jee-neet',
    name: 'JEE & NEET Science Suite',
    tagline: 'All 4 science subjects + exam operations',
    description:
      'Tailored for science & medical coaching institutes needing Physics, Chemistry, Mathematics, and Biology with full cohort controls.',
    tier: 'stem',
    modules: [
      'physics',
      'chemistry',
      'mathematics',
      'biology',
      'tests',
      'material',
      'departments',
      'batches',
      'users',
      'roles',
      'custom_modules',
    ],
  },
  {
    id: 'full-academy-suite',
    name: 'Full Academy Enterprise Suite',
    tagline: 'Complete unrestricted platform ceiling',
    description:
      'Grants every standard subject and administrative capability including custom modules, module requests, and immutable audit logs.',
    tier: 'enterprise',
    modules: [
      'physics',
      'chemistry',
      'mathematics',
      'biology',
      'tests',
      'material',
      'attendance',
      'departments',
      'batches',
      'users',
      'roles',
      'custom_modules',
      'module_requests',
      'audit_logs',
    ],
  },
]
