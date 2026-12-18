import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Building2, FileUp, ListChecks, Plus, Search, Trash2 } from 'lucide-react'
import { AppLayout } from '@/layouts/AppLayout'
import { Alert } from '@/components/ui/Alert'
import { AsyncState } from '@/components/ui/AsyncState'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Dialog } from '@/components/ui/Dialog'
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
import { StatusPill, WorkspaceHeader } from '@/components/dashboard/DashboardPrimitives'
import { MainsExamWorkspace } from '@/components/exams/MainsExamWorkspace'
import { QuestionBankPicker } from '@/components/exams/QuestionBankPicker'
import { useAuth } from '@/contexts/useAuth'
import { ROUTES } from '@/lib/constants'
import { validatePrelimsExamInput } from '@/lib/dashboard-view'
import {
  EXAM_DURATION_OPTIONS,
  EXAM_MARKS_OPTIONS,
  EXAM_PENALTY_OPTIONS,
  EXAM_SUBJECT_OPTIONS,
  PRELIMS_EXAM_PRESETS,
} from '@/lib/exam-presets'
import {
  EXAM_NAME_FORMAT_HINT,
  formatCountdown,
  formatExamStartDateTime,
  isFutureDateTime,
  resolvePrelimsEffectiveStatus,
  toDateTimeLocalValue,
} from '@/lib/exam-timer'
import { RIGHTS } from '@/lib/rights'
import { academyWorkspaceService, type BankQuestion } from '@/services/academy-workspace.service'
import { dashboardService } from '@/services/dashboard.service'
import { organizationService } from '@/services/organization.service'
import type { PrelimsExam, PrelimsQuestion } from '@/types/dashboard'
import type { OrganizationOut } from '@/types/organization'

const TEXTAREA_CLASS =
  'w-full resize-y rounded-md border border-border bg-surface-elevated px-3 py-2 text-sm text-foreground outline-none transition-colors focus:border-ring focus:ring-2 focus:ring-ring/20'

function newQuestion(subject: string): PrelimsQuestion {
  return {
    id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    subject: subject || 'General Studies',
    prompt: '',
    options: ['', '', '', ''],
    correctIndex: 0,
    explanation: '',
  }
}

export function ExamsPage() {
  const { user, access, hasRight } = useAuth()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const isSuperAdmin = access.heftin_admin
  const canManage =
    !access.student &&
    (access.heftin_admin || access.org_admin || hasRight(RIGHTS.TESTS_PUBLISH))

  const tenantOrgId = user?.organization?.id ?? 'heftin-academy-test-org'
  const tenantOrgName =
    user?.organization?.display_name || user?.organization?.name || 'Heftin Academy Test Organization'

  const [examTab, setExamTab] = useState<'prelims' | 'mains'>(() =>
    searchParams.get('tab') === 'mains' ? 'mains' : 'prelims',
  )
  const [mainsCreateTrigger, setMainsCreateTrigger] = useState(0)

  const [orgs, setOrgs] = useState<OrganizationOut[]>([])
  const [orgFilter, setOrgFilter] = useState<string>(() => (isSuperAdmin ? 'all' : tenantOrgId))
  const effectiveOrgFilter = isSuperAdmin ? orgFilter : tenantOrgId

  const [allPrelimsExams, setAllPrelimsExams] = useState<PrelimsExam[]>(() =>
    dashboardService.getPrelimsExams(),
  )
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'available' | 'upcoming' | 'completed'>('all')
  const [notice, setNotice] = useState<string | null>(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [examOrgId, setExamOrgId] = useState(tenantOrgId)
  const [selectedPreset, setSelectedPreset] = useState('')
  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState('General Studies I')
  const [customSubjectMode, setCustomSubjectMode] = useState(false)
  const [duration, setDuration] = useState('30')
  const [customDurationMode, setCustomDurationMode] = useState(false)
  const [marks, setMarks] = useState('2')
  const [customMarksMode, setCustomMarksMode] = useState(false)
  const [negative, setNegative] = useState('0.66')
  const [customNegativeMode, setCustomNegativeMode] = useState(false)
  const [startAt, setStartAt] = useState('')
  const [status, setStatus] = useState<'available' | 'upcoming'>('available')
  const [questions, setQuestions] = useState<PrelimsQuestion[]>([])
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    const hasPendingStart = allPrelimsExams.some(
      (exam) =>
        exam.startAt &&
        exam.status !== 'completed' &&
        new Date(exam.startAt).getTime() > nowMs,
    )
    if (!hasPendingStart) return
    const timer = window.setInterval(() => {
      setNowMs(Date.now())
    }, 1000)
    return () => window.clearInterval(timer)
  }, [allPrelimsExams, nowMs])

  useEffect(() => {
    if (!isSuperAdmin) return
    let active = true
    organizationService
      .listOrgs()
      .then((list) => {
        if (active) setOrgs(list)
      })
      .catch(() => {
        // Fallback org options derived from quotas and exam records
      })
    return () => {
      active = false
    }
  }, [isSuperAdmin])

  const orgOptions = useMemo(() => {
    const map = new Map<string, string>()
    if (!isSuperAdmin) {
      map.set(tenantOrgId, tenantOrgName)
    } else {
      map.set(tenantOrgId, tenantOrgName)
      for (const q of academyWorkspaceService.listQuotas()) {
        map.set(q.orgId, q.orgName)
      }
      for (const o of orgs) {
        map.set(o.id, o.name)
      }
      for (const ex of allPrelimsExams) {
        if (ex.orgId && ex.orgName && !map.has(ex.orgId)) {
          map.set(ex.orgId, ex.orgName)
        }
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }))
  }, [isSuperAdmin, tenantOrgId, tenantOrgName, orgs, allPrelimsExams])

  const exams = useMemo(() => {
    if (effectiveOrgFilter === 'all') return allPrelimsExams
    return allPrelimsExams.filter(
      (exam) => (exam.orgId || 'heftin-academy-test-org') === effectiveOrgFilter,
    )
  }, [allPrelimsExams, effectiveOrgFilter])

  const orgSummary = useMemo(
    () =>
      orgOptions.map((opt) => {
        const list = allPrelimsExams.filter(
          (e) => (e.orgId || 'heftin-academy-test-org') === opt.id,
        )
        return {
          orgId: opt.id,
          orgName: opt.name,
          total: list.length,
          published: list.filter((e) => resolvePrelimsEffectiveStatus(e, nowMs) !== 'upcoming')
            .length,
          upcoming: list.filter((e) => resolvePrelimsEffectiveStatus(e, nowMs) === 'upcoming')
            .length,
        }
      }),
    [orgOptions, allPrelimsExams, nowMs],
  )

  const bankMcqs = useMemo(
    () =>
      academyWorkspaceService
        .listQuestions(isSuperAdmin ? examOrgId : tenantOrgId)
        .filter((q) => q.type === 'prelims_mcq'),
    [isSuperAdmin, examOrgId, tenantOrgId],
  )

  const subjectOptions = useMemo(
    () =>
      Array.from(
        new Set(
          [
            ...EXAM_SUBJECT_OPTIONS,
            ...exams.map((e) => e.subject),
            ...bankMcqs.map((q) => q.subject),
          ]
            .map((s) => s.trim())
            .filter(Boolean),
        ),
      ),
    [exams, bankMcqs],
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return exams.filter((exam) => {
      const effectiveStatus = resolvePrelimsEffectiveStatus(exam, nowMs)
      const matchesStatus = statusFilter === 'all' || effectiveStatus === statusFilter
      const matchesSearch =
        !q ||
        exam.title.toLowerCase().includes(q) ||
        exam.subject.toLowerCase().includes(q) ||
        (exam.orgName ?? '').toLowerCase().includes(q)
      return matchesStatus && matchesSearch
    })
  }, [exams, search, statusFilter, nowMs])

  function switchTab(next: 'prelims' | 'mains') {
    setExamTab(next)
    setSearchParams(next === 'mains' ? { tab: 'mains' } : {}, { replace: true })
  }

  function applyPreset(presetId: string) {
    setSelectedPreset(presetId)
    const preset = PRELIMS_EXAM_PRESETS.find((item) => item.id === presetId)
    if (!preset) return
    setTitle(preset.title)
    setSubject(preset.subject)
    setCustomSubjectMode(!subjectOptions.includes(preset.subject))
    setDuration(preset.duration)
    setCustomDurationMode(!EXAM_DURATION_OPTIONS.includes(Number(preset.duration)))
    setMarks(preset.marks)
    setCustomMarksMode(!EXAM_MARKS_OPTIONS.includes(Number(preset.marks)))
    setNegative(preset.negative)
    setCustomNegativeMode(!EXAM_PENALTY_OPTIONS.includes(Number(preset.negative)))
    setErrors({})
  }

  function openCreate() {
    const defaultOrgId =
      isSuperAdmin && effectiveOrgFilter !== 'all' ? effectiveOrgFilter : tenantOrgId
    setEditingId(null)
    setExamOrgId(defaultOrgId)
    setSelectedPreset('')
    setTitle('')
    setSubject('General Studies I')
    setCustomSubjectMode(false)
    setDuration('30')
    setCustomDurationMode(false)
    setMarks('2')
    setCustomMarksMode(false)
    setNegative('0.66')
    setCustomNegativeMode(false)
    setStartAt('')
    setStatus('available')
    setQuestions([newQuestion('General Studies I')])
    setErrors({})
    setModalOpen(true)
  }

  function openEdit(exam: PrelimsExam) {
    const localStart = toDateTimeLocalValue(exam.startAt)
    setEditingId(exam.id)
    setExamOrgId(exam.orgId || tenantOrgId)
    setSelectedPreset('')
    setTitle(exam.title)
    setSubject(exam.subject)
    setCustomSubjectMode(!subjectOptions.includes(exam.subject))
    setDuration(String(exam.durationMinutes))
    setCustomDurationMode(!EXAM_DURATION_OPTIONS.includes(exam.durationMinutes))
    setMarks(String(exam.marksPerQuestion))
    setCustomMarksMode(!EXAM_MARKS_OPTIONS.includes(exam.marksPerQuestion))
    setNegative(String(exam.negativeMark))
    setCustomNegativeMode(!EXAM_PENALTY_OPTIONS.includes(exam.negativeMark))
    setStartAt(localStart)
    setStatus(
      isFutureDateTime(localStart)
        ? 'upcoming'
        : exam.status === 'upcoming'
          ? 'upcoming'
          : 'available',
    )
    setQuestions(exam.questions.length > 0 ? exam.questions : [newQuestion(exam.subject)])
    setErrors({})
    setModalOpen(true)
  }

  function handleStartAtChange(value: string) {
    setStartAt(value)
    if (isFutureDateTime(value)) {
      setStatus('upcoming')
    }
  }

  function handleAddBankQuestions(picked: BankQuestion[]) {
    if (picked.length === 0) return
    const imported: PrelimsQuestion[] = picked.map((item, idx) => ({
      id: `q-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      subject: item.subject,
      prompt: item.prompt,
      options: item.options.length >= 2 ? [...item.options] : ['', '', '', ''],
      correctIndex: item.correctIndex,
      explanation: item.modelAnswer,
    }))
    setQuestions((prev) => {
      const hasOnlyBlank =
        prev.length === 1 &&
        !prev[0].prompt.trim() &&
        prev[0].options.every((opt) => !opt.trim())
      return hasOnlyBlank ? imported : [...prev, ...imported]
    })
  }

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const futureStart = isFutureDateTime(startAt)
    const resolvedStatus: 'available' | 'upcoming' = futureStart ? 'upcoming' : status
    const startIso = startAt ? new Date(startAt).toISOString() : undefined
    const input = {
      title,
      subject,
      durationMinutes: Number(duration),
      marksPerQuestion: Number(marks),
      negativeMark: Number(negative),
      startAt: startAt || undefined,
      scheduledFor:
        futureStart && startIso
          ? `Starts ${formatExamStartDateTime(startIso)}`
          : resolvedStatus === 'available'
            ? 'Open now'
            : 'Scheduled',
      status: resolvedStatus,
      questions,
    }
    const validation = validatePrelimsExamInput(input)
    if (Object.keys(validation).length > 0) {
      setErrors(validation)
      return
    }

    const targetOrgId = isSuperAdmin ? examOrgId : tenantOrgId
    const targetOrgName =
      orgOptions.find((opt) => opt.id === targetOrgId)?.name || tenantOrgName

    const saved: PrelimsExam = {
      id: editingId ?? `prelims-${Date.now()}`,
      orgId: targetOrgId,
      orgName: targetOrgName,
      title: input.title.trim(),
      subject: input.subject.trim(),
      durationMinutes: input.durationMinutes,
      marksPerQuestion: input.marksPerQuestion,
      negativeMark: input.negativeMark,
      scheduledFor: input.scheduledFor,
      startAt: startIso,
      status: input.status,
      questions: input.questions.map((q) => ({
        ...q,
        prompt: q.prompt.trim(),
        options: q.options.map((o) => o.trim()),
        explanation: q.explanation.trim(),
      })),
    }

    setAllPrelimsExams(dashboardService.savePrelimsExam(saved))
    academyWorkspaceService.logActivity({
      actor: user?.full_name || 'User',
      role: user?.role?.display_name || (access.heftin_admin ? 'Super Admin' : 'Staff'),
      action: editingId ? 'Updated exam' : 'Published exam',
      target: `${saved.title} (${targetOrgName})`,
      category: 'exams',
    })
    setModalOpen(false)
    setNotice(`Exam "${saved.title}" saved for ${targetOrgName}.`)
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-7 py-2">
        <WorkspaceHeader
          initials="EX"
          title="Exam Operations"
          subtitle={
            canManage
              ? 'Manage Prelims objective mock tests, Mains subjective papers, answer-sheet uploads, and rubric evaluations.'
              : 'Launch timed Prelims mock tests or upload handwritten answer sheets for Mains subjective evaluation.'
          }
          meta={[
            { label: 'Prelims exams', value: exams.length },
            {
              label: 'Published',
              value: exams.filter((e) => resolvePrelimsEffectiveStatus(e, nowMs) !== 'upcoming')
                .length,
            },
            {
              label: 'Scheduled',
              value: exams.filter((e) => resolvePrelimsEffectiveStatus(e, nowMs) === 'upcoming')
                .length,
            },
          ]}
          actions={
            canManage ? (
              <Button
                size="sm"
                onClick={() =>
                  examTab === 'mains'
                    ? setMainsCreateTrigger((count) => count + 1)
                    : openCreate()
                }
              >
                <Plus size={14} className="mr-1.5" />
                {examTab === 'mains' ? 'Create Mains Paper' : 'Create Prelims Exam'}
              </Button>
            ) : undefined
          }
        />

        {/* Organisation-wise access control & switcher */}
        {isSuperAdmin ? (
          <Card className="space-y-4 p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <Building2 size={16} className="text-primary" aria-hidden="true" />
                <div>
                  <h2 className="text-sm font-semibold text-foreground-strong">
                    Organisation-wise Exam Access
                  </h2>
                  <p className="text-xs text-muted">
                    Scope Prelims papers, Mains answer-sheet evaluations, and Question Bank imports by institute.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  aria-label="Filter Exam Operations by organisation"
                  value={orgFilter}
                  onChange={(e) => setOrgFilter(e.target.value)}
                  className="h-9 w-64 text-xs"
                >
                  <option value="all">All organisations ({allPrelimsExams.length} Prelims)</option>
                  {orgOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.name}
                    </option>
                  ))}
                </Select>
                {orgFilter !== 'all' && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setOrgFilter('all')}>
                    Show all
                  </Button>
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {orgSummary.map((item) => {
                const selected = orgFilter === item.orgId
                return (
                  <button
                    key={item.orgId}
                    type="button"
                    onClick={() => setOrgFilter(selected ? 'all' : item.orgId)}
                    className={`rounded-lg border p-3.5 text-left transition-colors ${
                      selected
                        ? 'border-primary bg-primary-soft/35 ring-1 ring-primary'
                        : 'border-border bg-surface hover:border-primary/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-foreground-strong">
                        {item.orgName}
                      </span>
                      <StatusPill tone={selected ? 'active' : 'neutral'}>
                        {item.total} paper{item.total === 1 ? '' : 's'}
                      </StatusPill>
                    </div>
                    <p className="mt-1.5 text-[11px] text-muted">
                      {item.published} published {'\u00b7'} {item.upcoming} scheduled
                    </p>
                  </button>
                )
              })}
            </div>
          </Card>
        ) : (
          <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2.5 text-xs text-muted">
            <Building2 size={14} className="shrink-0 text-primary" aria-hidden="true" />
            <span>
              Organisation scope:{' '}
              <strong className="font-semibold text-foreground-strong">{tenantOrgName}</strong>
            </span>
          </div>
        )}

        {/* Prelims vs Mains Subjective Switcher */}
        <div
          role="tablist"
          aria-label="Examination format"
          className="inline-flex gap-2 rounded-lg border border-border bg-card p-1.5 shadow-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={examTab === 'prelims'}
            onClick={() => switchTab('prelims')}
            className={`inline-flex items-center gap-2 rounded-md px-5 py-2.5 text-xs font-semibold transition-colors ${
              examTab === 'prelims'
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'text-muted hover:text-foreground-strong'
            }`}
          >
            <ListChecks size={14} aria-hidden="true" />
            Prelims (Objective MCQ)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={examTab === 'mains'}
            onClick={() => switchTab('mains')}
            className={`inline-flex items-center gap-2 rounded-md px-5 py-2.5 text-xs font-semibold transition-colors ${
              examTab === 'mains'
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'text-muted hover:text-foreground-strong'
            }`}
          >
            <FileUp size={14} aria-hidden="true" />
            Mains Subjective &amp; Answer-Sheet Upload
          </button>
        </div>

        {examTab === 'mains' ? (
          <MainsExamWorkspace
            canManage={canManage}
            createTrigger={mainsCreateTrigger}
            selectedOrgId={effectiveOrgFilter}
            orgOptions={orgOptions}
          />
        ) : (
          <>
            {notice && <Alert variant="success">{notice}</Alert>}

            <Card className="space-y-6 p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative w-full sm:max-w-xs">
                  <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search exams..."
                    aria-label="Search exams"
                    className="h-9 pl-8 text-xs"
                  />
                </div>

                <div className="flex items-center gap-1.5 rounded-md border border-border bg-surface p-1.5">
                  {(['all', 'available', 'upcoming', 'completed'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setStatusFilter(tab)}
                      className={`rounded px-3 py-1.5 text-xs font-medium capitalize ${
                        statusFilter === tab
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted hover:text-foreground'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

          {filtered.length === 0 ? (
            <AsyncState state="empty" title="No exams found" description="Try adjusting your search or create a new exam." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Exam</TableHead>
                  <TableHead>Marking & Duration</TableHead>
                  <TableHead>Questions</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((exam) => {
                  const effectiveStatus = resolvePrelimsEffectiveStatus(exam, nowMs)
                  const countdown = formatCountdown(exam.startAt, nowMs)
                  const lockedByTimer = effectiveStatus === 'upcoming' && !countdown.hasStarted

                  return (
                    <TableRow key={exam.id}>
                      <TableCell>
                        <p className="font-medium text-foreground-strong">{exam.title}</p>
                        <p className="text-xs text-muted">
                          {exam.subject}
                          {isSuperAdmin && effectiveOrgFilter === 'all' && exam.orgName
                            ? ` \u00b7 ${exam.orgName}`
                            : ''}
                        </p>
                      </TableCell>
                      <TableCell className="text-xs text-muted">
                        <p>
                          {exam.durationMinutes} min {'\u00b7'} +{exam.marksPerQuestion} / {'\u2212'}{exam.negativeMark}
                        </p>
                        {exam.startAt && (
                          <p
                            className={`mt-0.5 text-[11px] font-medium ${
                              lockedByTimer ? 'text-amber-700' : 'text-emerald-700'
                            }`}
                          >
                            {lockedByTimer
                              ? `${countdown.label} (${formatExamStartDateTime(exam.startAt)})`
                              : `Started ${formatExamStartDateTime(exam.startAt)}`}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="tabular-nums text-xs">{exam.questions.length}</TableCell>
                      <TableCell>
                        <StatusPill
                          tone={
                            effectiveStatus === 'upcoming'
                              ? 'neutral'
                              : effectiveStatus === 'completed'
                                ? 'active'
                                : 'warning'
                          }
                        >
                          {effectiveStatus === 'upcoming' ? 'scheduled' : effectiveStatus}
                        </StatusPill>
                      </TableCell>
                      <TableCell className="text-right">
                        {canManage ? (
                          <div className="flex justify-end gap-1.5">
                            <Button variant="outline" size="sm" onClick={() => openEdit(exam)}>
                              Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Delete ${exam.title}`}
                              onClick={() => {
                                setAllPrelimsExams(dashboardService.deletePrelimsExam(exam.id))
                                setNotice(`Deleted "${exam.title}".`)
                              }}
                            >
                              <Trash2 size={14} className="text-danger" />
                            </Button>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            variant={lockedByTimer ? 'outline' : 'primary'}
                            disabled={lockedByTimer}
                            onClick={() => navigate(ROUTES.DASHBOARD)}
                          >
                            {lockedByTimer ? countdown.label || 'Scheduled' : 'Attempt'}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </Card>
          </>
        )}
      </div>

      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit exam' : 'Create exam'}
        className="max-w-3xl"
      >
        <form onSubmit={handleSave} className="space-y-6">
          {errors.questions && <Alert variant="error">{errors.questions}</Alert>}

          {isSuperAdmin && (
            <FormField label="Organisation *" htmlFor="expg-org">
              <Select
                id="expg-org"
                value={examOrgId}
                onChange={(e) => setExamOrgId(e.target.value)}
              >
                {orgOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.name}
                  </option>
                ))}
              </Select>
            </FormField>
          )}

          {!editingId && (
            <FormField label="Exam template preset" htmlFor="expg-preset">
              <Select
                id="expg-preset"
                value={selectedPreset}
                onChange={(e) => applyPreset(e.target.value)}
              >
                <option value="">Custom exam configuration...</option>
                {PRELIMS_EXAM_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label} ({preset.duration} min, +{preset.marks} / -{preset.negative})
                  </option>
                ))}
              </Select>
            </FormField>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Title *"
              htmlFor="expg-title"
              error={errors.title}
              hint={EXAM_NAME_FORMAT_HINT}
            >
              <Input
                id="expg-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. UPSC GS Paper I \u2014 Full Length Mock 04"
                required
              />
            </FormField>
            <FormField
              label="Subject *"
              htmlFor={customSubjectMode ? 'expg-subject' : 'expg-subject-select'}
              error={errors.subject}
              hint={customSubjectMode ? EXAM_NAME_FORMAT_HINT : undefined}
            >
              <div className="space-y-2">
                <Select
                  id="expg-subject-select"
                  value={customSubjectMode ? '__custom__' : subject}
                  onChange={(e) => {
                    if (e.target.value === '__custom__') {
                      setCustomSubjectMode(true)
                      setSubject('')
                    } else {
                      setCustomSubjectMode(false)
                      setSubject(e.target.value)
                    }
                  }}
                >
                  {subjectOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                  <option value="__custom__">Custom subject...</option>
                </Select>
                {customSubjectMode && (
                  <Input
                    id="expg-subject"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Enter custom subject..."
                    required
                  />
                )}
              </div>
            </FormField>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Minutes *" htmlFor="expg-dur-select" error={errors.durationMinutes}>
              <div className="space-y-2">
                <Select
                  id="expg-dur-select"
                  value={customDurationMode ? '__custom__' : String(Number(duration))}
                  onChange={(e) => {
                    if (e.target.value === '__custom__') {
                      setCustomDurationMode(true)
                    } else {
                      setCustomDurationMode(false)
                      setDuration(e.target.value)
                    }
                  }}
                >
                  {EXAM_DURATION_OPTIONS.map((m) => (
                    <option key={m} value={String(m)}>
                      {m} min
                    </option>
                  ))}
                  <option value="__custom__">Custom...</option>
                </Select>
                {customDurationMode && (
                  <Input
                    id="expg-dur"
                    type="number"
                    min={1}
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    required
                  />
                )}
              </div>
            </FormField>
            <FormField label="+ Marks *" htmlFor="expg-pos-select" error={errors.marksPerQuestion}>
              <div className="space-y-2">
                <Select
                  id="expg-pos-select"
                  value={customMarksMode ? '__custom__' : String(Number(marks))}
                  onChange={(e) => {
                    if (e.target.value === '__custom__') {
                      setCustomMarksMode(true)
                    } else {
                      setCustomMarksMode(false)
                      setMarks(e.target.value)
                    }
                  }}
                >
                  {EXAM_MARKS_OPTIONS.map((m) => (
                    <option key={m} value={String(m)}>
                      +{m} marks
                    </option>
                  ))}
                  <option value="__custom__">Custom...</option>
                </Select>
                {customMarksMode && (
                  <Input
                    id="expg-pos"
                    type="number"
                    step="0.25"
                    min={0.5}
                    value={marks}
                    onChange={(e) => setMarks(e.target.value)}
                    required
                  />
                )}
              </div>
            </FormField>
            <FormField label="Penalty (- marks)" htmlFor="expg-neg-select" error={errors.negativeMark}>
              <div className="space-y-2">
                <Select
                  id="expg-neg-select"
                  value={customNegativeMode ? '__custom__' : String(Number(negative))}
                  onChange={(e) => {
                    if (e.target.value === '__custom__') {
                      setCustomNegativeMode(true)
                    } else {
                      setCustomNegativeMode(false)
                      setNegative(e.target.value)
                    }
                  }}
                >
                  {EXAM_PENALTY_OPTIONS.map((p) => (
                    <option key={p} value={String(p)}>
                      {p === 0 ? '0 (No penalty)' : `-${p} marks`}
                    </option>
                  ))}
                  <option value="__custom__">Custom...</option>
                </Select>
                {customNegativeMode && (
                  <Input
                    id="expg-neg"
                    type="number"
                    step="0.01"
                    min={0}
                    value={negative}
                    onChange={(e) => setNegative(e.target.value)}
                    required
                  />
                )}
              </div>
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <FormField
                label="Exam start timer (optional)"
                htmlFor="expg-start"
                error={errors.startAt}
                hint={
                  startAt && isFutureDateTime(startAt)
                    ? 'Future start timer set. Status automatically switches to Scheduled until start time.'
                    : 'Optional start date & time. Future start times automatically set status to Scheduled.'
                }
              >
                <div className="flex items-center gap-2">
                  <Input
                    id="expg-start"
                    type="datetime-local"
                    value={startAt}
                    onChange={(e) => handleStartAtChange(e.target.value)}
                  />
                  {startAt && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setStartAt('')
                        if (status === 'upcoming') setStatus('available')
                      }}
                    >
                      Clear
                    </Button>
                  )}
                </div>
              </FormField>
            </div>
            <FormField
              label="Status"
              htmlFor="expg-status"
              hint={
                isFutureDateTime(startAt)
                  ? 'Locked to Scheduled by active start timer.'
                  : undefined
              }
            >
              <Select
                id="expg-status"
                value={isFutureDateTime(startAt) ? 'upcoming' : status}
                disabled={isFutureDateTime(startAt)}
                onChange={(e) => setStatus(e.target.value as 'available' | 'upcoming')}
              >
                <option value="available">Published</option>
                <option value="upcoming">Scheduled</option>
              </Select>
            </FormField>
          </div>

          <div className="space-y-4 border-t border-border pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-semibold text-foreground-strong">
                Questions ({questions.length}) {'\u00b7'} unlimited length
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setQuestions((p) => [...p, newQuestion(subject)])}
              >
                <Plus size={13} className="mr-1" />
                New question
              </Button>
            </div>

            <QuestionBankPicker
              questionType="prelims_mcq"
              orgId={isSuperAdmin ? examOrgId : tenantOrgId}
              isSuperAdmin={isSuperAdmin}
              existingPrompts={questions.map((q) => q.prompt)}
              onAddQuestions={handleAddBankQuestions}
            />

            {questions.map((q, idx) => (
              <div key={q.id} className="space-y-4 rounded-lg border border-border bg-surface p-5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>Question {idx + 1}</span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setQuestions((p) =>
                          p.map((item) =>
                            item.id === q.id ? { ...item, options: [...item.options, ''] } : item,
                          ),
                        )
                      }
                      className="text-primary hover:underline"
                    >
                      + Add option
                    </button>
                    {questions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setQuestions((p) => p.filter((item) => item.id !== q.id))}
                        className="text-danger hover:underline"
                      >
                        Remove question
                      </button>
                    )}
                  </div>
                </div>

                <textarea
                  rows={3}
                  placeholder="Enter full question statement (no character limit)..."
                  value={q.prompt}
                  onChange={(e) =>
                    setQuestions((p) =>
                      p.map((item) => (item.id === q.id ? { ...item, prompt: e.target.value } : item)),
                    )
                  }
                  className={TEXTAREA_CLASS}
                />

                <div className="space-y-3">
                  {q.options.map((opt, oIdx) => (
                    <div key={oIdx} className="flex items-start gap-2">
                      <input
                        type="radio"
                        name={`expg-correct-${q.id}`}
                        checked={q.correctIndex === oIdx}
                        onChange={() =>
                          setQuestions((p) =>
                            p.map((item) => (item.id === q.id ? { ...item, correctIndex: oIdx } : item)),
                          )
                        }
                        className="mt-2.5 accent-primary"
                        aria-label={`Mark option ${String.fromCharCode(65 + oIdx)} correct`}
                      />
                      <div className="flex-1 space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-muted">
                          <span>Option {String.fromCharCode(65 + oIdx)}</span>
                          {q.options.length > 2 && (
                            <button
                              type="button"
                              onClick={() =>
                                setQuestions((p) =>
                                  p.map((item) => {
                                    if (item.id !== q.id) return item
                                    const nextOpts = item.options.filter((_, i) => i !== oIdx)
                                    const nextCorrect =
                                      item.correctIndex === oIdx
                                        ? 0
                                        : item.correctIndex > oIdx
                                          ? item.correctIndex - 1
                                          : item.correctIndex
                                    return { ...item, options: nextOpts, correctIndex: nextCorrect }
                                  }),
                                )
                              }
                              className="text-danger hover:underline"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                        <textarea
                          rows={2}
                          placeholder={`Option ${String.fromCharCode(65 + oIdx)} (no character limit)...`}
                          value={opt}
                          onChange={(e) =>
                            setQuestions((p) =>
                              p.map((item) =>
                                item.id === q.id
                                  ? {
                                      ...item,
                                      options: item.options.map((v, i) => (i === oIdx ? e.target.value : v)),
                                    }
                                  : item,
                              ),
                            )
                          }
                          className={TEXTAREA_CLASS}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <textarea
                  rows={2}
                  placeholder="Model explanation (optional, no character limit)..."
                  value={q.explanation}
                  onChange={(e) =>
                    setQuestions((p) =>
                      p.map((item) => (item.id === q.id ? { ...item, explanation: e.target.value } : item)),
                    )
                  }
                  className={TEXTAREA_CLASS}
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-3 border-t border-border pt-4">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save exam</Button>
          </div>
        </form>
      </Dialog>
    </AppLayout>
  )
}
