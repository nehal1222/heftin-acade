import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { CalendarCheck2, CheckCircle2, KeyRound, Pencil, ShieldCheck } from 'lucide-react'
import { AppLayout } from '@/layouts/AppLayout'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table'
import {
  MetricCard,
  SectionHeader,
  StatusPill,
  WorkspaceHeader,
} from '@/components/dashboard/DashboardPrimitives'
import {
  BatchAccessSection,
  type BatchAccessMode,
} from '@/components/profile/BatchAccessSection'
import { useAuth } from '@/contexts/useAuth'
import { getErrorMessage } from '@/lib/axios'
import { ROUTES } from '@/lib/constants'
import {
  EXAM_FAMILIES,
  INDIVIDUAL_SUBJECT_OPTIONS,
  TARGET_YEARS,
  validateLearnerProfileStep,
} from '@/lib/individual-onboarding'
import {
  isValidIndianMobile,
  MOBILE_FORMAT_ERROR,
  MOBILE_FORMAT_HINT,
  normalizeIndianMobile,
} from '@/lib/mobile'
import { RIGHTS } from '@/lib/rights'
import { academyWorkspaceService } from '@/services/academy-workspace.service'
import { attendanceService, getAttendanceRateTone } from '@/services/attendance.service'
import { authService } from '@/services/auth.service'
import type { AttendanceSummaryResult } from '@/types/attendance'

export function SettingsPage() {
  const { user, access, hasRight, reloadMe } = useAuth()
  const isLearner = access.student || user?.role?.name === 'individual'
  const isOrgStudent = access.student && Boolean(user?.organization)
  const isEmailVerified = access.heftin_admin
    ? Boolean(
        user?.email_verified_at ||
          (user?.profile?.email_verified && user?.profile?.email_verified_at),
      )
    : Boolean(user?.email_verified_at || user?.profile?.email_verified)
  const canViewSelfAttendance =
    isOrgStudent && hasRight(RIGHTS.ATTENDANCE_VIEW_SELF)
  const batchAccessMode: BatchAccessMode | null =
    !user?.organization || access.student || access.heftin_admin
      ? null
      : access.org_admin
        ? 'org_admin'
        : 'faculty'

  const [isEditingAccount, setIsEditingAccount] = useState(false)
  const [accountFullName, setAccountFullName] = useState(user?.full_name ?? '')
  const [accountMobile, setAccountMobile] = useState(user?.mobile ?? '')
  const [accountCity, setAccountCity] = useState(user?.profile?.city ?? '')
  const [accountBio, setAccountBio] = useState(user?.profile?.bio ?? '')
  const [accountErrors, setAccountErrors] = useState<Record<string, string>>({})
  const [accountSaving, setAccountSaving] = useState(false)
  const [accountMessage, setAccountMessage] = useState('')
  const [accountError, setAccountError] = useState('')

  const [isEditingLearner, setIsEditingLearner] = useState(
    () => !user?.profile?.profile_completed,
  )
  const [profileFullName, setProfileFullName] = useState(user?.full_name ?? '')
  const [profileMobile, setProfileMobile] = useState(user?.mobile ?? '')
  const [targetExam, setTargetExam] = useState(user?.profile?.target_exam || EXAM_FAMILIES[0])
  const [targetYear, setTargetYear] = useState(user?.profile?.target_year || TARGET_YEARS[1])
  const [preferredSubjects, setPreferredSubjects] = useState<string[]>(
    user?.profile?.preferred_subjects?.length
      ? user.profile.preferred_subjects
      : ['General Studies', 'Indian Polity'],
  )
  const [studyHours, setStudyHours] = useState(String(user?.profile?.study_hours_per_week || 24))
  const [city, setCity] = useState(user?.profile?.city ?? '')
  const [bio, setBio] = useState(user?.profile?.bio ?? '')
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({})
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileMessage, setProfileMessage] = useState('')
  const [profileError, setProfileError] = useState('')
  const lastUserIdRef = useRef<string | undefined>(user?.id)

  useEffect(() => {
    const userSwitched = lastUserIdRef.current !== user?.id
    lastUserIdRef.current = user?.id

    setAccountFullName(user?.full_name ?? '')
    setAccountMobile(user?.mobile ?? '')
    setAccountCity(user?.profile?.city ?? '')
    setAccountBio(user?.profile?.bio ?? '')

    setProfileFullName(user?.full_name ?? '')
    setProfileMobile(user?.mobile ?? '')
    setTargetExam(user?.profile?.target_exam || EXAM_FAMILIES[0])
    setTargetYear(user?.profile?.target_year || TARGET_YEARS[1])
    setPreferredSubjects(
      user?.profile?.preferred_subjects?.length
        ? user.profile.preferred_subjects
        : ['General Studies', 'Indian Polity'],
    )
    setStudyHours(String(user?.profile?.study_hours_per_week || 24))
    setCity(user?.profile?.city ?? '')
    setBio(user?.profile?.bio ?? '')

    if (userSwitched) {
      setIsEditingAccount(false)
      setIsEditingLearner(!user?.profile?.profile_completed)
      setAccountMessage('')
      setAccountError('')
      setAccountErrors({})
      setProfileMessage('')
      setProfileError('')
      setProfileErrors({})
    }
  }, [user])

  const localAttendanceSummary = useMemo<AttendanceSummaryResult>(
    () =>
      canViewSelfAttendance
        ? academyWorkspaceService.getStudentAttendanceSummary({
            studentId: user?.id,
            studentEmail: user?.email,
          })
        : {
            totalSessions: 0,
            present: 0,
            late: 0,
            absent: 0,
            attendanceRate: 0,
            records: [],
          },
    [canViewSelfAttendance, user?.id, user?.email],
  )
  const [liveAttendanceSummary, setLiveAttendanceSummary] =
    useState<AttendanceSummaryResult | null>(null)

  useEffect(() => {
    if (!canViewSelfAttendance) {
      setLiveAttendanceSummary(null)
      return
    }
    let active = true
    attendanceService
      .getStudentAttendanceSummary({
        studentId: user?.id,
        studentEmail: user?.email,
      })
      .then((res) => {
        if (active) setLiveAttendanceSummary(res)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [canViewSelfAttendance, user?.id, user?.email])

  const attendanceSummary = liveAttendanceSummary ?? localAttendanceSummary

  function toggleSubject(subject: string) {
    setPreferredSubjects((prev) =>
      prev.includes(subject) ? prev.filter((item) => item !== subject) : [...prev, subject],
    )
    setProfileErrors((prev) => ({ ...prev, preferred_subjects: '' }))
  }

  function startEditingAccount() {
    setAccountFullName(user?.full_name ?? '')
    setAccountMobile(user?.mobile ?? '')
    setAccountCity(user?.profile?.city ?? '')
    setAccountBio(user?.profile?.bio ?? '')
    setAccountErrors({})
    setAccountError('')
    setAccountMessage('')
    setIsEditingAccount(true)
  }

  function cancelEditingAccount() {
    setAccountFullName(user?.full_name ?? '')
    setAccountMobile(user?.mobile ?? '')
    setAccountCity(user?.profile?.city ?? '')
    setAccountBio(user?.profile?.bio ?? '')
    setAccountErrors({})
    setAccountError('')
    setIsEditingAccount(false)
  }

  async function handleSaveAccountProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAccountMessage('')
    setAccountError('')

    const errors: Record<string, string> = {}
    if (accountFullName.trim().length < 2) {
      errors.full_name = 'Enter your full name (at least 2 characters).'
    }
    if (!isValidIndianMobile(accountMobile)) {
      errors.mobile = MOBILE_FORMAT_ERROR
    }
    if (Object.keys(errors).length > 0) {
      setAccountErrors(errors)
      return
    }

    setAccountErrors({})
    setAccountSaving(true)
    try {
      await authService.updateProfile({
        full_name: accountFullName.trim(),
        mobile: normalizeIndianMobile(accountMobile),
        ...(!isLearner
          ? {
              city: accountCity.trim(),
              bio: accountBio.trim(),
            }
          : {}),
      })
      academyWorkspaceService.logActivity({
        actor: accountFullName.trim() || user?.full_name || 'User',
        actorId: user?.id,
        actorEmail: user?.email,
        orgId: user?.organization?.id,
        role: user?.role?.display_name || (access.heftin_admin ? 'Super Admin' : 'Member'),
        action: 'Updated account profile',
        target: accountFullName.trim(),
        category: 'system',
      })
      await reloadMe()
      setIsEditingAccount(false)
      setAccountMessage('Profile updated successfully.')
    } catch (err) {
      setAccountError(getErrorMessage(err, 'Unable to update your profile.'))
    } finally {
      setAccountSaving(false)
    }
  }

  function startEditingLearner() {
    setProfileFullName(user?.full_name ?? '')
    setProfileMobile(user?.mobile ?? '')
    setTargetExam(user?.profile?.target_exam || EXAM_FAMILIES[0])
    setTargetYear(user?.profile?.target_year || TARGET_YEARS[1])
    setPreferredSubjects(
      user?.profile?.preferred_subjects?.length
        ? user.profile.preferred_subjects
        : ['General Studies', 'Indian Polity'],
    )
    setStudyHours(String(user?.profile?.study_hours_per_week || 24))
    setCity(user?.profile?.city ?? '')
    setBio(user?.profile?.bio ?? '')
    setProfileErrors({})
    setProfileError('')
    setProfileMessage('')
    setIsEditingLearner(true)
  }

  function cancelEditingLearner() {
    setProfileFullName(user?.full_name ?? '')
    setProfileMobile(user?.mobile ?? '')
    setTargetExam(user?.profile?.target_exam || EXAM_FAMILIES[0])
    setTargetYear(user?.profile?.target_year || TARGET_YEARS[1])
    setPreferredSubjects(
      user?.profile?.preferred_subjects?.length
        ? user.profile.preferred_subjects
        : ['General Studies', 'Indian Polity'],
    )
    setStudyHours(String(user?.profile?.study_hours_per_week || 24))
    setCity(user?.profile?.city ?? '')
    setBio(user?.profile?.bio ?? '')
    setProfileErrors({})
    setProfileError('')
    setIsEditingLearner(false)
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
    if (!isValidIndianMobile(profileMobile)) {
      validation.mobile = MOBILE_FORMAT_ERROR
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
        mobile: normalizeIndianMobile(profileMobile),
        target_exam: targetExam,
        target_year: targetYear,
        preferred_subjects: preferredSubjects,
        study_hours_per_week: Number(studyHours),
        city: city.trim(),
        bio: bio.trim(),
      })
      academyWorkspaceService.logActivity({
        actor: profileFullName.trim() || user?.full_name || 'Learner',
        actorId: user?.id,
        actorEmail: user?.email,
        orgId: user?.organization?.id,
        role: user?.role?.display_name || 'Learner',
        action: 'Updated learner profile & exam goal',
        target: `${targetExam} ${targetYear}`,
        category: 'system',
      })
      await reloadMe()
      setIsEditingLearner(false)
      setProfileMessage('Learner profile saved. You can edit it anytime.')
    } catch (err) {
      setProfileError(getErrorMessage(err, 'Unable to update your learner profile.'))
    } finally {
      setProfileSaving(false)
    }
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-4xl space-y-8 py-2">
        <WorkspaceHeader
          initials="AC"
          title="My profile"
          subtitle={
            isLearner
              ? 'Manage your account security, exam preferences, and recent activity.'
              : 'Manage your account security, batch access, and workspace preferences.'
          }
        />

        <Card className="space-y-6 p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3.5">
            <div>
              <h2 className="text-base font-semibold text-foreground-strong">Account &amp; security</h2>
              <p className="mt-0.5 text-xs text-muted">
                Review your account details, edit your profile, and manage your password anytime.
              </p>
            </div>
            {!isEditingAccount && (
              <Button type="button" variant="outline" size="sm" onClick={startEditingAccount}>
                <Pencil size={13} className="mr-1.5" aria-hidden="true" />
                Edit profile
              </Button>
            )}
          </div>

          {accountMessage && <Alert variant="success">{accountMessage}</Alert>}
          {accountError && <Alert variant="error">{accountError}</Alert>}

          {isEditingAccount ? (
            <form onSubmit={(e) => void handleSaveAccountProfile(e)} className="space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <FormField label="Full name *" htmlFor="acct-name" error={accountErrors.full_name}>
                  <Input
                    id="acct-name"
                    value={accountFullName}
                    onChange={(e) => {
                      setAccountFullName(e.target.value)
                      setAccountErrors((prev) => ({ ...prev, full_name: '' }))
                    }}
                    disabled={accountSaving}
                    required
                  />
                </FormField>
                <FormField
                  label="Mobile number"
                  htmlFor="acct-mobile"
                  error={accountErrors.mobile}
                  hint={MOBILE_FORMAT_HINT}
                >
                  <Input
                    id="acct-mobile"
                    type="tel"
                    value={accountMobile}
                    onChange={(e) => {
                      setAccountMobile(e.target.value)
                      if (accountErrors.mobile) {
                        setAccountErrors((prev) => ({ ...prev, mobile: '' }))
                      }
                    }}
                    placeholder="+91 98100 10001"
                    disabled={accountSaving}
                  />
                </FormField>
                {!isLearner && (
                  <>
                    <FormField label="City / Location" htmlFor="acct-city">
                      <Input
                        id="acct-city"
                        value={accountCity}
                        onChange={(e) => setAccountCity(e.target.value)}
                        placeholder="e.g. Bengaluru"
                        disabled={accountSaving}
                      />
                    </FormField>
                    <FormField label="Bio / Role note" htmlFor="acct-bio">
                      <Input
                        id="acct-bio"
                        value={accountBio}
                        onChange={(e) => setAccountBio(e.target.value)}
                        placeholder="Short profile summary"
                        disabled={accountSaving}
                      />
                    </FormField>
                  </>
                )}
              </div>
              <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={cancelEditingAccount}
                  disabled={accountSaving}
                >
                  Cancel
                </Button>
                <Button type="submit" loading={accountSaving}>
                  Save changes
                </Button>
              </div>
            </form>
          ) : (
            <dl className="grid gap-6 text-sm sm:grid-cols-2">
              <div className="space-y-1">
                <dt className="text-xs font-medium text-muted">Full name</dt>
                <dd className="font-medium text-foreground-strong">
                  {user?.full_name || '\u2014'}
                </dd>
              </div>
              <div className="space-y-1">
                <dt className="text-xs font-medium text-muted">Email</dt>
                <dd className="flex flex-wrap items-center gap-2 text-foreground">
                  <span>{user?.email || '\u2014'}</span>
                  {isEmailVerified && (
                    <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                      <CheckCircle2 size={11} aria-hidden="true" />
                      Verified
                    </span>
                  )}
                </dd>
              </div>
              <div className="space-y-1">
                <dt className="text-xs font-medium text-muted">Mobile</dt>
                <dd className="text-foreground">{user?.mobile || '\u2014'}</dd>
              </div>
              <div className="space-y-1">
                <dt className="text-xs font-medium text-muted">Workspace</dt>
                <dd className="text-foreground">
                  {user?.organization?.display_name ||
                    user?.organization?.name ||
                    (access.heftin_admin ? 'Heftin Platform' : 'Personal Account')}
                </dd>
              </div>
              <div className="space-y-1">
                <dt className="text-xs font-medium text-muted">Role</dt>
                <dd className="text-foreground">
                  {access.heftin_admin ? 'Super Admin' : user?.role?.display_name || 'Member'}
                </dd>
              </div>
              {!isLearner && user?.profile?.city && (
                <div className="space-y-1">
                  <dt className="text-xs font-medium text-muted">City / Location</dt>
                  <dd className="text-foreground">{user.profile.city}</dd>
                </div>
              )}
              {!isLearner && user?.profile?.bio && (
                <div className="space-y-1 sm:col-span-2">
                  <dt className="text-xs font-medium text-muted">Bio</dt>
                  <dd className="text-foreground">{user.profile.bio}</dd>
                </div>
              )}
            </dl>
          )}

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

        {batchAccessMode && (
          <BatchAccessSection
            mode={batchAccessMode}
            surface="profile"
          />
        )}

        {canViewSelfAttendance && (
          <Card className="space-y-5 p-6 sm:p-7">
            <div className="flex items-start justify-between gap-3">
              <SectionHeader
                title="My attendance record"
                description="Cohort session attendance tracked by your faculty and batch coordinators."
              />
              <CalendarCheck2 size={18} className="mt-1 shrink-0 text-primary" />
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard
                label="Attendance Rate"
                value={
                  attendanceSummary.totalSessions > 0
                    ? `${attendanceSummary.attendanceRate}%`
                    : '\u2014'
                }
                valueClassName={
                  getAttendanceRateTone(
                    attendanceSummary.attendanceRate,
                    attendanceSummary.totalSessions,
                  ).textClass
                }
                hint={`${attendanceSummary.totalSessions} sessions recorded`}
              />
              <MetricCard label="Present" value={attendanceSummary.present} hint="Full attendance" />
              <MetricCard label="Late" value={attendanceSummary.late} hint="Partial credit" />
              <MetricCard label="Absent" value={attendanceSummary.absent} hint="Missed sessions" />
            </div>

            {attendanceSummary.records.length > 0 && (
              <div className="space-y-2 border-t border-border pt-4">
                <p className="text-xs font-semibold text-foreground-strong">
                  Recent attendance sessions
                </p>
                <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Session</TableHead>
                    <TableHead>Batch</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Marked By</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {attendanceSummary.records.slice(0, 12).map((record) => (
                    <TableRow key={record.id}>
                      <TableCell className="whitespace-nowrap font-mono text-xs text-muted">
                        {record.date}
                      </TableCell>
                      <TableCell>
                        <p className="text-sm font-medium text-foreground-strong">
                          {record.sessionLabel}
                        </p>
                        {record.note && <p className="text-xs text-muted">{record.note}</p>}
                      </TableCell>
                      <TableCell className="text-xs text-muted">{record.batchName}</TableCell>
                      <TableCell>
                        <StatusPill
                          tone={
                            record.status === 'present'
                              ? 'active'
                              : record.status === 'late'
                                ? 'warning'
                                : 'neutral'
                          }
                        >
                          {record.status}
                        </StatusPill>
                      </TableCell>
                      <TableCell className="text-xs text-muted">{record.markedBy}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              </div>
            )}
          </Card>
        )}

        {isLearner && (
          <Card className="space-y-6 p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3.5">
              <div>
                <h2 className="text-base font-semibold text-foreground-strong">
                  Learner profile &amp; exam goal
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Used to personalize your Prelims mocks, Mains answer-writing queue, and analytics.
                </p>
              </div>
              {!isEditingLearner && (
                <Button type="button" variant="outline" size="sm" onClick={startEditingLearner}>
                  <Pencil size={13} className="mr-1.5" aria-hidden="true" />
                  Edit profile
                </Button>
              )}
            </div>

            {profileMessage && <Alert variant="success">{profileMessage}</Alert>}
            {profileError && <Alert variant="error">{profileError}</Alert>}

            {isEditingLearner ? (
              <form onSubmit={(e) => void handleSaveLearnerProfile(e)} className="space-y-6">
                <div className="grid gap-5 sm:grid-cols-2">
                  <FormField label="Full name *" htmlFor="prof-name" error={profileErrors.full_name}>
                    <Input
                      id="prof-name"
                      value={profileFullName}
                      onChange={(e) => setProfileFullName(e.target.value)}
                      disabled={profileSaving}
                      required
                    />
                  </FormField>
                  <FormField
                    label="Mobile number"
                    htmlFor="prof-mobile"
                    error={profileErrors.mobile}
                    hint={MOBILE_FORMAT_HINT}
                  >
                    <Input
                      id="prof-mobile"
                      type="tel"
                      value={profileMobile}
                      onChange={(e) => {
                        setProfileMobile(e.target.value)
                        if (profileErrors.mobile) {
                          setProfileErrors((prev) => ({ ...prev, mobile: '' }))
                        }
                      }}
                      placeholder="+91 98100 10001"
                      disabled={profileSaving}
                    />
                  </FormField>
                </div>

                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  <FormField label="Target exam *" htmlFor="prof-exam" error={profileErrors.target_exam}>
                    <Select
                      id="prof-exam"
                      value={targetExam}
                      onChange={(e) => setTargetExam(e.target.value)}
                      disabled={profileSaving}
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
                      disabled={profileSaving}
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
                      disabled={profileSaving}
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
                      disabled={profileSaving}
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
                          disabled={profileSaving}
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
                    disabled={profileSaving}
                  />
                </FormField>

                <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
                  {user?.profile?.profile_completed && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={cancelEditingLearner}
                      disabled={profileSaving}
                    >
                      Cancel
                    </Button>
                  )}
                  <Button type="submit" loading={profileSaving}>
                    Save learner profile
                  </Button>
                </div>
              </form>
            ) : (
              <dl className="grid gap-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1">
                  <dt className="text-xs font-medium text-muted">Target exam</dt>
                  <dd className="font-medium text-foreground-strong">
                    {user?.profile?.target_exam || '\u2014'}
                  </dd>
                </div>
                <div className="space-y-1">
                  <dt className="text-xs font-medium text-muted">Target year</dt>
                  <dd className="font-medium text-foreground-strong">
                    {user?.profile?.target_year || '\u2014'}
                  </dd>
                </div>
                <div className="space-y-1">
                  <dt className="text-xs font-medium text-muted">City / Town</dt>
                  <dd className="text-foreground">{user?.profile?.city || '\u2014'}</dd>
                </div>
                <div className="space-y-1">
                  <dt className="text-xs font-medium text-muted">Study hours / week</dt>
                  <dd className="tabular-nums text-foreground">
                    {user?.profile?.study_hours_per_week
                      ? `${user.profile.study_hours_per_week} hrs`
                      : '\u2014'}
                  </dd>
                </div>
                <div className="space-y-1.5 sm:col-span-2 lg:col-span-4">
                  <dt className="text-xs font-medium text-muted">Focus subjects</dt>
                  <dd className="flex flex-wrap gap-2">
                    {user?.profile?.preferred_subjects?.length ? (
                      user.profile.preferred_subjects.map((subj) => (
                        <span
                          key={subj}
                          className="rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground"
                        >
                          {subj}
                        </span>
                      ))
                    ) : (
                      <span className="text-muted">{'\u2014'}</span>
                    )}
                  </dd>
                </div>
                {user?.profile?.bio && (
                  <div className="space-y-1 sm:col-span-2 lg:col-span-4">
                    <dt className="text-xs font-medium text-muted">Preparation goal / bio</dt>
                    <dd className="text-foreground">{user.profile.bio}</dd>
                  </div>
                )}
              </dl>
            )}
          </Card>
        )}

      </div>
    </AppLayout>
  )
}
