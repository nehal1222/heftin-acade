import { X } from 'lucide-react'
import { ContactRequestForm } from '@/components/contact/ContactRequestForm'
import type { InquiryCategory } from '@/types/contact'

interface ContactModalProps {
  isOpen: boolean
  onClose: () => void
  initialCategory?: InquiryCategory
}

export function ContactModal({
  isOpen,
  onClose,
  initialCategory = 'general',
}: ContactModalProps) {
  if (!isOpen) return null

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="contact-modal-title" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-sm" onClick={onClose}>
      <div className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-card border border-border bg-surface-elevated p-6 shadow-2xl sm:p-8" onClick={(event) => event.stopPropagation()}>
        <button type="button" onClick={onClose} aria-label="Close contact form" className="absolute right-4 top-4 grid size-9 place-items-center rounded-full text-muted hover:bg-surface hover:text-foreground">
          <X size={20} aria-hidden="true" />
        </button>
        <h2 id="contact-modal-title" className="pr-10 font-display text-heading-sm font-semibold text-foreground-strong">Get in touch</h2>
        <p className="mt-1 text-body-sm text-muted">We’ll use your details to respond to this enquiry.</p>
        <div className="mt-5">
          <ContactRequestForm initialCategory={initialCategory} compact />
        </div>
      </div>
    </div>
  )
}
