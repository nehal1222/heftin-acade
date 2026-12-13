import { GraduationCap } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ContactRequestForm } from '@/components/contact/ContactRequestForm'
import { ROUTES } from '@/lib/constants'

export function ContactPage() {
  return (
    <main className="min-h-screen bg-surface px-4 py-8 text-foreground font-sans">
      <div className="mx-auto w-full max-w-2xl">
        <header className="mb-6 flex items-center justify-between">
          <Link to={ROUTES.HOME} className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-control bg-primary text-primary-foreground shadow-sm">
              <GraduationCap size={20} aria-hidden="true" />
            </span>
            <span className="font-display text-heading-sm font-semibold text-foreground-strong">Heftin Academy</span>
          </Link>
          <Link to={ROUTES.LOGIN} className="text-body-sm font-semibold text-primary hover:text-primary-dark">Sign in</Link>
        </header>

        <section className="rounded-card border border-border bg-surface-elevated p-6 shadow-sm sm:p-8">
          <p className="text-caption font-semibold uppercase tracking-wide text-primary">Contact</p>
          <h1 className="mt-1 font-display text-heading-lg font-semibold text-foreground-strong">How can we help?</h1>
          <p className="mt-2 text-body-sm text-muted">Send a general enquiry, request access, book a demo, or ask for support.</p>
          <div className="mt-6">
            <ContactRequestForm />
          </div>
        </section>

        <p className="mt-5 text-center text-caption text-muted">
          Looking for institute access? <Link to={ROUTES.REQUEST_ACCESS} className="font-semibold text-primary hover:text-primary-dark">Open the institute form</Link>
        </p>
      </div>
    </main>
  )
}
