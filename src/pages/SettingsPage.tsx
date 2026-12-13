import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, KeyRound, ShieldCheck } from 'lucide-react'
import { AppLayout } from '@/layouts/AppLayout'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Checkbox } from '@/components/ui/Checkbox'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { SectionHeader, WorkspaceHeader } from '@/components/dashboard/DashboardPrimitives'
import { useAuth } from '@/contexts/useAuth'
import { getErrorMessage } from '@/lib/axios'
import { ROUTES } from '@/lib/constants'
import {
  EXAM_FAMILIES,
  INDIVIDUAL_SUBJECT_OPTIONS,
  TARGET_YEARS,
  validateLearnerProfileStep,
} from '@/lib/individual-onboarding'
import { getAccessToken } from '@/lib/storage'
import { academyWorkspaceService, type WorkspaceSettings } from '@/services/academy-workspace.service'
import { authService } from '@/services/auth.service'
import { developmentAuthService } from '@/services/development-auth.service'

export function SettingsPage() {
  const { user, access, reloadMe } = useAuth()
  const isAdmin = access.heftin_admin || access.org_admin
  const isLearner = access.student || user?.role?.name === 'individual'
  const isDemoMode = developmentAuthService.isAccessToken(getAccessToken())

  const [settings, setSettings] = useState<WorkspaceSettings>(() =>
    academyWorkspaceService.getSettings(),
  )
  const [saved, setSaved] = useState(false)

  // Editable Learner Profile state
  const [profileFullName, setProfileFullName] = useState(user?.full_name ?? '')
  const [profileMobile, setProfileMobile] = useState(user?.mobile ?? '')
  const [targetExam, setTargetExam] = useState(user?.profile?.target_exam ?? EXAM_FAMILIES[0])
  const [targetYear, setTargetYear] = useState(user?.profile?.target_year ?? TARGET_YEARS[1])
  const [preferredSubjects, setPreferredSubjects] = useState<string[]>(
    user?.profile?.preferred_subjects?.length
      ? user.profile.preferred_subjects
      : ['General Studies', 'Indian Polity'],
  )
  const [studyHours, setStudyHours] = useState(String(user?.profile?.study_hours_per_week ?? 24))
  const [city, setCity] = useState(user?.profile?.city ?? '')
  const [bio, setBio] = useState(user?.profile?.bio ?? '')
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({})
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileMessage, setProfileMessage] = useState('')
  const [profileError, setProfileError] = useState('')

  useEffect(() => {
    setProfileFullName(user?.full_name ?? '')
    setProfileMobile(user?.mobile ?? '')
    setTargetExam(user?.profile?.target_exam ?? EXAM_FAMILIES[0])
    setTargetYear(user?.profile?.target_year ?? TARGET_YEARS[1])
    setPreferredSubjects(
      user?.profile?.preferred_subjects?.length
        ? user.profile.preferred_subjects
        : ['General Studies', 'Indian Polity'],
    )
    setStudyHours(String(user?.profile?.study_hours_per_week ?? 24))
    setCity(user?.profile?.city ?? '')
    setBio(user?.profile?.bio ?? '')
    setProfileMessage('')
    setProfileError('')
    setProfileErrors({})
  }, [user])

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    academyWorkspaceService.saveSettings(settings)
    academyWorkspaceService.logActivity({
      actor: user?.full_name || 'User',
      role: user?.role?.display_name || (access.heftin_admin ? 'Super Admin' : 'Admin'),
      action: 'Updated workspace settings',
      target: settings.academyName,
      category: 'system',
    })
    setSaved(true)
  }

  function toggleSubject(subject: string) {
    setPreferredSubjects((prev) =>
      prev.includes(subject) ? prev.filter((item) => item !== subject) : [...prev, subject],
    )
    setProfileErrors((prev) => ({ ...prev, preferred_subjects: '' }))
  }

  async function handleSaveLearnerProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setProfileMessage('')
    setProfileError('')

    const validation = validateLearnerProfileStep({
      target_exam: targetExam,
      target_year: targetYear,
      preferred_subjects: preferredSubjects,
      study_hours_per_week: Number(studyHours),
      city,
    })

    if (profileFullName.trim().length < 2) {
      validation.full_name = 'Enter your full name.'
    }

    if (Object.keys(validation).length > 0) {
      setProfileErrors(validation)
      return
    }

    setProfileErrors({})
    setProfileSaving(true)
    try {
      await authService.updateProfile({
        full_name: profileFullName.trim(),
        mobile: profileMobile.trim() || null,
        target_exam: targetExam,
        target_year: targetYear,
        preferred_subjects: preferredSubjects,
        study_hours_per_week: Number(studyHours),
        city: city.trim(),
        bio: bio.trim(),
      })
      await reloadMe()
      setProfileMessage('Learner profile updated.')
    } catch (err) {
      setProfileError(getErrorMessage(err, 'Unable to update your learner profile.'))
    } finally {
      setProfileSaving(false)
    }
  }

  function handleResetDemo() {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('heftin_')) {
        localStorage.removeItem(key)
      }
    }
    window.location.reload()
  }

  const initials =
    (user?.full_name || user?.email || 'U')
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'ST'

  return (
    <AppLayout>
      <div className="mx-auto max-w-4xl space-y-8 py-2">
        <WorkspaceHeader
          initials={initials}
          title="My profile"
          subtitle="Account security, learner preferences, and examination defaults."
          actions={
            <div className="flex flex-wrap items-center gap-3">
              {isDemoMode && (
                <Button variant="outline" size="sm" onClick={handleResetDemo}>
                  Reset sample data
                </Button>
              )}
              <Link
                to={ROUTES.CHANGE_PASSWORD}
                className="inline-flex h-9 items-center gap-2 rounded-md border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-surface"
              >
                <KeyRound size={14} className="text-primary" aria-hidden="true" />
                Change password
              </Link>
            </div>
          }
        />

        {saved && <Alert variant="success">Settings saved.</Alert>}

        <Card className="space-y-6 p-6 sm:p-7">
          <SectionHeader
            title="Account & security"
            description="Review your verified account details and manage your sign-in password anytime."
          />
          <dl className="grid gap-6 text-sm sm:grid-cols-2">
            <div className="space-y-1">
              <dt className="text-xs font-medium text-muted">Full name</dt>
              <dd className="font-medium text-foreground-strong">
                {user?.full_name || '—'}
              </dd>
            </div>
            <div className="space-y-1">
              <dt className="text-xs font-medium text-muted">Email</dt>
              <dd className="flex flex-wrap items-center gap-2 text-foreground">
                <span>{user?.email || '—'}</span>
                {user?.profile?.email_verified && (
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                    <CheckCircle2 size={11} aria-hidden="true" />
                    Verified
                  </span>
                )}
              </dd>
            </div>
            <div className="space-y-1">
              <dt className="text-xs font-medium text-muted">Workspace</dt>
              <dd className="text-foreground">
                {user?.organization?.display_name ||
                  user?.organization?.name ||
                  (access.heftin_admin ? 'Heftin Platform' : 'Individual Learner Account')}
              </dd>
            </div>
            <div className="space-y-1">
              <dt className="text-xs font-medium text-muted">Role</dt>
              <dd className="text-foreground">
                {access.heftin_admin ? 'Super Admin' : user?.role?.display_name || 'Member'}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-surface px-5 py-4">
            <div className="flex items-start gap-3">
              <ShieldCheck size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-xs font-semibold text-foreground-strong">Password &amp; sign-in security</p>
                <p className="text-xs leading-relaxed text-muted">
                  Change your password voluntarily whenever you want to rotate your credentials.
                </p>
              </div>
            </div>
            <Link
              to={ROUTES.CHANGE_PASSWORD}
              className="inline-flex h-9 items-center gap-2 rounded-md border border-primary/30 bg-primary-soft px-4 text-xs font-semibold text-primary-dark hover:bg-primary hover:text-primary-foreground"
            >
              <KeyRound size={13} aria-hidden="true" />
              Change password
            </Link>
          </div>
        </Card>

        {isLearner && (
          <Card className="p-6 sm:p-7">
            <form onSubmit={(e) => void handleSaveLearnerProfile(e)} className="space-y-6">
              <SectionHeader
                title="Learner profile & exam goal"
                description="Used to personalize your Prelims mocks, Mains answer-writing queue, and analytics."
              />

              {profileMessage && <Alert variant="success">{profileMessage}</Alert>}
              {profileError && <Alert variant="error">{profileError}</Alert>}

              <div className="grid gap-5 sm:grid-cols-2">
                <FormField label="Full name *" htmlFor="prof-name" error={profileErrors.full_name}>
                  <Input
                    id="prof-name"
                    value={profileFullName}
                    onChange={(e) => setProfileFullName(e.target.value)}
                    required
                  />
                </FormField>
                <FormField label="Mobile number" htmlFor="prof-mobile">
                  <Input
                    id="prof-mobile"
                    value={profileMobile}
                    onChange={(e) => setProfileMobile(e.target.value)}
                    placeholder="+91 98XXX XXXXX"
                  />
                </FormField>
              </div>

              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                <FormField label="Target exam *" htmlFor="prof-exam" error={profileErrors.target_exam}>
                  <Select
                    id="prof-exam"
                    value={targetExam}
                    onChange={(e) => setTargetExam(e.target.value)}
                  >
                    {EXAM_FAMILIES.map((exam) => (
                      <option key={exam} value={exam}>
                        {exam}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField label="Target year *" htmlFor="prof-year" error={profileErrors.target_year}>
                  <Select
                    id="prof-year"
                    value={targetYear}
                    onChange={(e) => setTargetYear(e.target.value)}
                  >
                    {TARGET_YEARS.map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField label="City / Town *" htmlFor="prof-city" error={profileErrors.city}>
                  <Input
                    id="prof-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Bengaluru"
                    required
                  />
                </FormField>
                <FormField
                  label="Study hours / week *"
                  htmlFor="prof-hours"
                  error={profileErrors.study_hours_per_week}
                >
                  <Input
                    id="prof-hours"
                    type="number"
                    min={1}
                    max={100}
                    value={studyHours}
                    onChange={(e) => setStudyHours(e.target.value)}
                    required
                  />
                </FormField>
              </div>

              <div className="space-y-2.5">
                <span className="block text-xs font-medium text-foreground-strong">
                  Focus subjects ({preferredSubjects.length} selected)
                </span>
                <div className="flex flex-wrap gap-2.5">
                  {INDIVIDUAL_SUBJECT_OPTIONS.map((subj) => {
                    const active = preferredSubjects.includes(subj)
                    return (
                      <button
                        key={subj}
                        type="button"
                        onClick={() => toggleSubject(subj)}
                        className={`rounded-md border px-3.5 py-2 text-xs font-medium transition-colors ${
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
                {profileErrors.preferred_subjects && (
                  <p className="text-xs text-danger">{profileErrors.preferred_subjects}</p>
                )}
              </div>

              <FormField label="Preparation goal / bio" htmlFor="prof-bio">
                <Input
                  id="prof-bio"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Share your study target or optional subject focus"
                />
              </FormField>

              <div className="flex justify-end border-t border-border pt-4">
                <Button type="submit" loading={profileSaving}>
                  Save learner profile
                </Button>
              </div>
            </form>
          </Card>
        )}

        {isAdmin && (
          <Card className="p-6 sm:p-7">
            <form onSubmit={handleSave} className="space-y-6">
              <SectionHeader
                title="Examination & security defaults"
                description="Applied when authoring new Prelims papers and temporary passwords."
              />

              <FormField label="Academy display name" htmlFor="set-name">
                <Input
                  id="set-name"
                  value={settings.academyName}
                  onChange={(e) => {
                    setSaved(false)
                    setSettings((s) => ({ ...s, academyName: e.target.value }))
                  }}
                />
              </FormField>

              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                <FormField label="Prelims duration (min)" htmlFor="set-dur">
                  <Input
                    id="set-dur"
                    type="number"
                    min={5}
                    value={settings.defaultPrelimsMinutes}
                    onChange={(e) => {
                      setSaved(false)
                      setSettings((s) => ({ ...s, defaultPrelimsMinutes: Number(e.target.value) }))
                    }}
                  />
                </FormField>
                <FormField label="+ Marks" htmlFor="set-pos">
                  <Input
                    id="set-pos"
                    type="number"
                    step="0.5"
                    min={0.5}
                    value={settings.defaultPositiveMark}
                    onChange={(e) => {
                      setSaved(false)
                      setSettings((s) => ({ ...s, defaultPositiveMark: Number(e.target.value) }))
                    }}
                  />
                </FormField>
                <FormField label="− Negative mark" htmlFor="set-neg">
                  <Input
                    id="set-neg"
                    type="number"
                    step="0.01"
                    min={0}
                    value={settings.defaultNegativeMark}
                    onChange={(e) => {
                      setSaved(false)
                      setSettings((s) => ({ ...s, defaultNegativeMark: Number(e.target.value) }))
                    }}
                  />
                </FormField>
                <FormField label="Temp password expiry (h)" htmlFor="set-exp">
                  <Input
                    id="set-exp"
                    type="number"
                    min={1}
                    value={settings.passwordExpiryHours}
                    onChange={(e) => {
                      setSaved(false)
                      setSettings((s) => ({ ...s, passwordExpiryHours: Number(e.target.value) }))
                    }}
                  />
                </FormField>
              </div>

              <div className="space-y-3.5 pt-2">
                <label className="flex items-center gap-3 text-sm text-foreground">
                  <Checkbox
                    checked={settings.enforceStrictTimer}
                    onChange={(e) => {
                      setSaved(false)
                      setSettings((s) => ({ ...s, enforceStrictTimer: e.target.checked }))
                    }}
                  />
                  Auto-submit Prelims exams when timer reaches 00:00
                </label>
                <label className="flex items-center gap-3 text-sm text-foreground">
                  <Checkbox
                    checked={settings.showExplanationsAfterSubmit}
                    onChange={(e) => {
                      setSaved(false)
                      setSettings((s) => ({ ...s, showExplanationsAfterSubmit: e.target.checked }))
                    }}
                  />
                  Show answer key and model explanations immediately after submission
                </label>
              </div>

              <div className="flex justify-end border-t border-border pt-4">
                <Button type="submit">Save settings</Button>
              </div>
            </form>
          </Card>
        )}
      </div>
    </AppLayout>
  )
}