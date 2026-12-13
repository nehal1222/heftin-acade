import { GraduationCap } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ContactRequestForm } from '@/components/contact/ContactRequestForm'
import { ROUTES } from '@/lib/constants'

export function OnboardingRequestPage() {
  return (
    <main className="min-h-screen bg-surface px-4 py-8 text-foreground font-sans">
      <div className="mx-auto w-full max-w-2xl">
        <Link to={ROUTES.HOME} className="mb-6 flex items-center justify-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-control bg-primary text-primary-foreground shadow-sm">
            <GraduationCap size={20} aria-hidden="true" />
          </span>
          <span className="font-display text-heading-sm font-semibold text-foreground-strong">Heftin Academy</span>
        </Link>

        <section className="rounded-card border border-border bg-surface-elevated p-6 shadow-sm sm:p-8">
          <p className="text-caption font-semibold uppercase tracking-wide text-primary">For institutes</p>
          <h1 className="mt-1 font-display text-heading-lg font-semibold text-foreground-strong">Request organization access</h1>
          <p className="mt-2 text-body-sm text-muted">
            Tell us about your institute. This sends an enquiry for review; it does not create an account automatically.
          </p>
          <div className="mt-6">
            <ContactRequestForm initialCategory="request_access" />
          </div>
        </section>

        <div className="mt-5 flex justify-center gap-4 text-caption font-medium">
          <Link to={ROUTES.LOGIN} className="text-primary hover:text-primary-dark">Already registered? Sign in</Link>
          <Link to={ROUTES.HOME} className="text-muted hover:text-foreground">Back to home</Link>
        </div>
      </div>
    </main>
  )
}
