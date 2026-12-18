import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  RefreshCw,
} from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { useAuth } from '@/contexts/useAuth'
import { getErrorMessage, getFieldErrors } from '@/lib/axios'
import { ROUTES } from '@/lib/constants'
import {
  EXAM_FAMILIES,
  INDIVIDUAL_SUBJECT_OPTIONS,
  TARGET_YEARS,
  validateIndividualAccountStep,
  validateLearnerProfileStep,
  validateVerificationCode,
} from '@/lib/individual-onboarding'
import { setTokens } from '@/lib/storage'
import { authService } from '@/services/auth.service'

type OnboardingStep = 1 | 2 | 3

const STEPS: ReadonlyArray<{ num: OnboardingStep; label: string }> = [
  { num: 1, label: 'Account' },
  { num: 2, label: 'Verify' },
  { num: 3, label: 'Profile' },
]

export function IndividualSignupFlow() {
  const navigate = useNavigate()
  const { reloadMe } = useAuth()

  const [step, setStep] = useState<OnboardingStep>(1)
  const [submitting, setSubmitting] = useState(false)
  const [serverError, setServerError] = useState('')
  const [statusMessage, setStatusMessage] = useState('')

  // Step 1: Account Creation
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [mobile, setMobile] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  // Step 2: Email Verification
  const [otpCode, setOtpCode] = useState('')
  const [previewOtp, setPreviewOtp] = useState<string | null>(null)
  const [resendCooldown, setResendCooldown] = useState(0)
  const [resending, setResending] = useState(false)

  // Step 3: Profile Setup
  const [targetExam, setTargetExam] = useState<string>(EXAM_FAMILIES[0])
  const [targetYear, setTargetYear] = useState<string>(TARGET_YEARS[1])
  const [preferredSubjects, setPreferredSubjects] = useState<string[]>([
    'General Studies',
    'Indian Polity',
  ])
  const [studyHours, setStudyHours] = useState('25')
  const [city, setCity] = useState('')
  const [bio, setBio] = useState('')
  const [reviewAccountOpen, setReviewAccountOpen] = useState(false)
  const [reviewProfileOpen, setReviewProfileOpen] = useState(false)

  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [resendCooldown])

  function handleAccountSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setServerError('')
    setStatusMessage('')

    const validation = validateIndividualAccountStep({
      full_name: fullName,
      email,
      mobile,
      password,
      confirm_password: confirmPassword,
      accepted_terms: acceptedTerms,
    })

    if (Object.keys(validation).length > 0) {
      setFieldErrors(validation)
      return
    }

    setFieldErrors({})
    setReviewAccountOpen(true)
  }

  async function confirmAccountSubmit() {
    setServerError('')
    setStatusMessage('')
    setFieldErrors({})
    setSubmitting(true)
    try {
      const response = await authService.registerIndividual({
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        mobile: mobile.trim() || undefined,
        password,
        accepted_terms: acceptedTerms,
      })

      setReviewAccountOpen(false)
      setPreviewOtp(response.preview_otp ?? null)
      setResendCooldown(30)
      setStatusMessage(`Verification code sent to ${response.email}.`)
      setStep(2)
    } catch (err) {
      setReviewAccountOpen(false)
      setFieldErrors(getFieldErrors(err))
      setServerError(getErrorMessage(err, 'Unable to create your account right now.'))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleVerifySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setServerError('')
    setStatusMessage('')

    const codeError = validateVerificationCode(otpCode)
    if (codeError) {
      setFieldErrors({ code: codeError })
      return
    }

    setFieldErrors({})
    setSubmitting(true)
    try {
      const session = await authService.verifyIndividual({
        email: email.trim().toLowerCase(),
        code: otpCode.trim(),
      })

      setTokens(session.token.access_token, session.token.refresh_token, true)
      await reloadMe()
      setStatusMessage('Email verified. Complete your profile to open your workspace.')
      setStep(3)
    } catch (err) {
      setServerError(getErrorMessage(err, 'Verification failed. Check your 6-digit code.'))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleResendCode() {
    if (resendCooldown > 0 || resending) return
    setResending(true)
    setServerError('')
    try {
      const res = await authService.resendIndividualVerification(email.trim().toLowerCase())
      setPreviewOtp(res.preview_otp ?? null)
      setResendCooldown(30)
      setStatusMessage(`A new verification code was sent to ${res.email}.`)
    } catch (err) {
      setServerError(getErrorMessage(err, 'Could not resend verification code.'))
    } finally {
      setResending(false)
    }
  }

  function toggleSubject(subject: string) {
    setPreferredSubjects((prev) =>
      prev.includes(subject) ? prev.filter((item) => item !== subject) : [...prev, subject],
    )
    setFieldErrors((prev) => ({ ...prev, preferred_subjects: '' }))
  }

  function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setServerError('')

    const validation = validateLearnerProfileStep({
      target_exam: targetExam,
      target_year: targetYear,
      preferred_subjects: preferredSubjects,
      study_hours_per_week: Number(studyHours),
      city,
    })

    if (Object.keys(validation).length > 0) {
      setFieldErrors(validation)
      return
    }

    setFieldErrors({})
    setReviewProfileOpen(true)
  }

  async function confirmProfileSubmit() {
    setServerError('')
    setFieldErrors({})
    setSubmitting(true)
    try {
      await authService.updateProfile({
        full_name: fullName.trim(),
        mobile: mobile.trim() || null,
        target_exam: targetExam,
        target_year: targetYear,
        preferred_subjects: preferredSubjects,
        study_hours_per_week: Number(studyHours),
        city: city.trim(),
        bio: bio.trim(),
      })
      setReviewProfileOpen(false)
      await reloadMe()
      navigate(ROUTES.DASHBOARD, { replace: true })
    } catch (err) {
      setReviewProfileOpen(false)
      setServerError(getErrorMessage(err, 'Unable to save your learner profile.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div id="individualContainer" className="space-y-6 text-left">
      {/* Clean Horizontal Stepper */}
      <ol className="flex items-center gap-3 border-b border-border pb-5">
        {STEPS.map((item, idx) => {
          const isComplete = step > item.num
          const isCurrent = step === item.num
          return (
            <li key={item.num} className="flex flex-1 items-center gap-2.5 last:flex-none">
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                  isComplete
                    ? 'bg-emerald-600 text-white'
                    : isCurrent
                      ? 'bg-primary text-primary-foreground'
                      : 'border border-border bg-surface text-muted'
                }`}
              >
                {isComplete ? <Check size={12} /> : item.num}
              </span>
              <span
                className={`text-xs font-semibold whitespace-nowrap ${
                  isCurrent ? 'text-foreground-strong' : 'text-muted'
                }`}
              >
                {item.label}
              </span>
              {idx < STEPS.length - 1 && (
                <span className="h-px flex-1 bg-border" aria-hidden="true" />
              )}
            </li>
          )
        })}
      </ol>

      {serverError && <Alert variant="error">{serverError}</Alert>}
      {statusMessage && <Alert variant="success">{statusMessage}</Alert>}

      {/* STEP 1: ACCOUNT CREATION */}
      {step === 1 && (
        <form onSubmit={(e) => void handleAccountSubmit(e)} className="space-y-5" noValidate>
          <FormField label="Full name *" htmlFor="ind-fullname" error={fieldErrors.full_name}>
            <Input
              id="ind-fullname"
              placeholder="e.g. Aarav Sharma"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value)
                setFieldErrors((p) => ({ ...p, full_name: '' }))
              }}
              className="h-11 px-3.5"
              required
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Email address *" htmlFor="ind-email" error={fieldErrors.email}>
              <Input
                id="ind-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  setFieldErrors((p) => ({ ...p, email: '' }))
                }}
                className="h-11 px-3.5"
                required
              />
            </FormField>

            <FormField label="Mobile (optional)" htmlFor="ind-mobile" error={fieldErrors.mobile}>
              <Input
                id="ind-mobile"
                type="tel"
                placeholder="+91 98XXX XXXXX"
                value={mobile}
                onChange={(e) => {
                  setMobile(e.target.value)
                  setFieldErrors((p) => ({ ...p, mobile: '' }))
                }}
                className="h-11 px-3.5"
              />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Password *" htmlFor="ind-password" error={fieldErrors.password}>
              <div className="relative">
                <Input
                  id="ind-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Min. 8 chars (letters + digits)"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    setFieldErrors((p) => ({ ...p, password: '' }))
                  }}
                  className="h-11 pl-3.5 pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground-strong"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </FormField>

            <FormField
              label="Confirm password *"
              htmlFor="ind-confirm"
              error={fieldErrors.confirm_password}
            >
              <Input
                id="ind-confirm"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value)
                  setFieldErrors((p) => ({ ...p, confirm_password: '' }))
                }}
                className="h-11 px-3.5"
                required
              />
            </FormField>
          </div>

          <div className="space-y-1.5 pt-1">
            <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-muted">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => {
                  setAcceptedTerms(e.target.checked)
                  setFieldErrors((p) => ({ ...p, accepted_terms: '' }))
                }}
                className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
              />
              <span>I agree to the Terms of Service and Privacy Policy.</span>
            </label>
            {fieldErrors.accepted_terms && (
              <p className="text-xs text-danger">{fieldErrors.accepted_terms}</p>
            )}
          </div>

          <div className="pt-1">
            <Button type="submit" className="h-11 w-full text-sm" loading={submitting}>
              <span>Continue to verification</span>
              <ArrowRight size={15} className="ml-1.5" aria-hidden="true" />
            </Button>
          </div>
        </form>
      )}

      {/* STEP 2: EMAIL VERIFICATION */}
      {step === 2 && (
        <form onSubmit={(e) => void handleVerifySubmit(e)} className="space-y-5" noValidate>
          <p className="text-sm leading-relaxed text-muted">
            Enter the 6-digit verification code sent to{' '}
            <strong className="font-semibold text-foreground-strong">
              {email.trim().toLowerCase()}
            </strong>
            .
          </p>

          {previewOtp && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 bg-surface px-4 py-3 text-xs">
              <span className="text-primary-dark">
                Preview code: <strong className="font-mono text-sm">{previewOtp}</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setOtpCode(previewOtp)
                  setFieldErrors({})
                }}
                className="font-semibold text-primary hover:underline"
              >
                Auto-fill
              </button>
            </div>
          )}

          <FormField label="Verification code *" htmlFor="ind-otp" error={fieldErrors.code}>
            <Input
              id="ind-otp"
              inputMode="numeric"
              maxLength={6}
              placeholder="000000"
              value={otpCode}
              onChange={(e) => {
                setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                setFieldErrors({})
              }}
              className="h-12 text-center font-mono text-lg tracking-[0.35em]"
              required
            />
          </FormField>

          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => {
                setStep(1)
                setServerError('')
                setStatusMessage('')
              }}
              className="inline-flex items-center gap-1.5 text-muted hover:text-foreground-strong"
            >
              <ArrowLeft size={13} />
              Edit email
            </button>

            <button
              type="button"
              disabled={resendCooldown > 0 || resending}
              onClick={() => void handleResendCode()}
              className="inline-flex items-center gap-1.5 font-semibold text-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw size={12} className={resending ? 'animate-spin' : ''} />
              {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend code'}
            </button>
          </div>

          <Button type="submit" className="h-11 w-full text-sm" loading={submitting}>
            <span>Verify &amp; continue</span>
            <CheckCircle2 size={15} className="ml-1.5" aria-hidden="true" />
          </Button>
        </form>
      )}

      {/* STEP 3: LEARNER PROFILE SETUP */}
      {step === 3 && (
        <form onSubmit={(e) => void handleProfileSubmit(e)} className="space-y-5" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Target examination *" htmlFor="ind-exam" error={fieldErrors.target_exam}>
              <Select
                id="ind-exam"
                value={targetExam}
                onChange={(e) => setTargetExam(e.target.value)}
                className="h-11 px-3.5"
              >
                {EXAM_FAMILIES.map((exam) => (
                  <option key={exam} value={exam}>
                    {exam}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField label="Target attempt year *" htmlFor="ind-year" error={fieldErrors.target_year}>
              <Select
                id="ind-year"
                value={targetYear}
                onChange={(e) => setTargetYear(e.target.value)}
                className="h-11 px-3.5"
              >
                {TARGET_YEARS.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="City / Town *" htmlFor="ind-city" error={fieldErrors.city}>
              <Input
                id="ind-city"
                placeholder="e.g. Bengaluru"
                value={city}
                onChange={(e) => {
                  setCity(e.target.value)
                  setFieldErrors((p) => ({ ...p, city: '' }))
                }}
                className="h-11 px-3.5"
                required
              />
            </FormField>

            <FormField
              label="Study hours / week *"
              htmlFor="ind-hours"
              error={fieldErrors.study_hours_per_week}
            >
              <Input
                id="ind-hours"
                type="number"
                min={1}
                max={100}
                value={studyHours}
                onChange={(e) => setStudyHours(e.target.value)}
                className="h-11 px-3.5"
                required
              />
            </FormField>
          </div>

          <div className="space-y-2.5">
            <span className="block text-xs font-medium text-foreground-strong">
              Focus subjects * ({preferredSubjects.length} selected)
            </span>
            <div className="flex flex-wrap gap-2">
              {INDIVIDUAL_SUBJECT_OPTIONS.map((subj) => {
                const active = preferredSubjects.includes(subj)
                return (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => toggleSubject(subj)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-card text-foreground hover:bg-surface'
                    }`}
                  >
                    {subj}
                  </button>
                )
              })}
            </div>
            {fieldErrors.preferred_subjects && (
              <p className="text-xs text-danger">{fieldErrors.preferred_subjects}</p>
            )}
          </div>

          <FormField label="Preparation goal (optional)" htmlFor="ind-bio">
            <Input
              id="ind-bio"
              placeholder="e.g. Daily Mains answer writing and weekly Prelims mocks"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="h-11 px-3.5"
            />
          </FormField>

          <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-between">
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => navigate(ROUTES.DASHBOARD, { replace: true })}
            >
              Skip for now
            </Button>
            <Button type="submit" className="h-11" loading={submitting}>
              Finish setup
            </Button>
          </div>
        </form>
      )}

      <p className="border-t border-border pt-5 text-center text-xs text-muted">
        Already have an account?{' '}
        <Link
          to={ROUTES.LOGIN}
          className="font-semibold text-primary hover:text-primary-dark"
        >
          Login
        </Link>
      </p>

      <Dialog
        open={reviewAccountOpen}
        onClose={() => {
          if (!submitting) setReviewAccountOpen(false)
        }}
        title="Review account details"
        description="Recheck your details below. Click Back to edit if you want to fix any mistake."
        className="max-w-xl"
      >
        <div className="space-y-5">
          <dl className="grid gap-4 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-muted">Full name</dt>
              <dd className="mt-0.5 text-base font-semibold text-foreground-strong">
                {fullName.trim()}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted">Email address</dt>
              <dd className="mt-0.5 break-all text-sm font-medium text-foreground">
                {email.trim().toLowerCase()}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted">Mobile</dt>
              <dd className="mt-0.5 text-sm text-foreground">{mobile.trim() || 'Not provided'}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted">Password</dt>
              <dd className="mt-0.5 font-mono text-sm text-foreground">
                {'•'.repeat(Math.min(12, password.length || 8))}
              </dd>
            </div>
          </dl>
          <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setReviewAccountOpen(false)}
              disabled={submitting}
            >
              Back to edit
            </Button>
            <Button
              type="button"
              onClick={() => void confirmAccountSubmit()}
              loading={submitting}
            >
              <CheckCircle2 size={16} className="mr-1.5" />
              Verify &amp; continue
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={reviewProfileOpen}
        onClose={() => {
          if (!submitting) setReviewProfileOpen(false)
        }}
        title="Review profile details"
        description="Recheck your profile setup below before saving."
        className="max-w-xl"
      >
        <div className="space-y-5">
          <dl className="grid gap-4 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-muted">Full name</dt>
              <dd className="mt-0.5 text-base font-semibold text-foreground-strong">
                {fullName.trim() || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted">Target exam</dt>
              <dd className="mt-0.5 text-base font-semibold text-foreground-strong">
                {targetExam} ({targetYear})
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted">City / Town</dt>
              <dd className="mt-0.5 text-sm font-medium text-foreground">{city.trim()}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted">Study hours / week</dt>
              <dd className="mt-0.5 text-sm font-medium text-foreground">{studyHours} hrs/week</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium text-muted">
                Focus subjects ({preferredSubjects.length})
              </dt>
              <dd className="mt-2 flex flex-wrap gap-2">
                {preferredSubjects.map((subj) => (
                  <span
                    key={subj}
                    className="rounded-full border border-primary/25 bg-card px-3 py-1 text-sm font-medium text-foreground-strong"
                  >
                    {subj}
                  </span>
                ))}
              </dd>
            </div>
            {bio.trim() && (
              <div className="sm:col-span-2">
                <dt className="text-xs font-medium text-muted">Preparation goal</dt>
                <dd className="mt-1.5 rounded-md border border-border bg-card p-3 text-sm text-foreground">
                  {bio.trim()}
                </dd>
              </div>
            )}
          </dl>
          <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setReviewProfileOpen(false)}
              disabled={submitting}
            >
              Back to edit
            </Button>
            <Button
              type="button"
              onClick={() => void confirmProfileSubmit()}
              loading={submitting}
            >
              <CheckCircle2 size={16} className="mr-1.5" />
              Verify &amp; save profile
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  )
}
