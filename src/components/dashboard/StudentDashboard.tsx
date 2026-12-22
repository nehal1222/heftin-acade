import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { BookOpen, CalendarCheck2, CheckCircle2, Clock, Download, FileText, Flag, Plus } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { AsyncState } from '@/components/ui/AsyncState'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { CeilingNotice } from '@/components/ui/CeilingNotice'
import { Dialog } from '@/components/ui/Dialog'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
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
  WorkspaceTabs,
} from '@/components/dashboard/DashboardPrimitives'
import { MainsExamWorkspace } from '@/components/exams/MainsExamWorkspace'
import { PyqExplorer } from '@/components/learning/PyqExplorer'
import { useAuth } from '@/contexts/useAuth'
import { ACADEMY_ROUTES } from '@/lib/academy-routes'
import { computeSubjectAccuracy, scorePrelimsAttempt } from '@/lib/dashboard-view'
import { getCeilingTier, RIGHTS } from '@/lib/rights'
import { academyWorkspaceService } from '@/services/academy-workspace.service'
import { batchAccessService } from '@/services/batch-access.service'
import { dashboardService } from '@/services/dashboard.service'
import { formatFileSize, materialService } from '@/services/material.service'
import type {
  PrelimsAttemptRecord,
  PrelimsAttemptResult,
  PrelimsExam,
  StudentStudyGoal,
  StudyMaterialItem,
} from '@/types/dashboard'
type StudentTab = 'exams' | 'mains' | 'materials' | 'batches' | 'performance' | 'pyqs'

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60)
  const secs = totalSeconds % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export function StudentDashboard() {

  const { user, subjects, scopes, hasRight } = useAuth()
  const rights = useMemo(() => user?.rights ?? [], [user?.rights])
  const isIndividual = !user?.organization
  const ceilingTier = isIndividual ? 'full' : getCeilingTier(rights, { subjects })

  const canTakePrelims = hasRight(RIGHTS.TESTS_VIEW)
  const canViewMaterials = hasRight(RIGHTS.MATERIAL_VIEW)

  const attendanceSummary = useMemo(
    () =>
      academyWorkspaceService.getStudentAttendanceSummary({
        studentId: user?.id,
        studentEmail: user?.email,
      }),
    [user?.id, user?.email],
  )

  const [searchParams, setSearchParams] = useSearchParams()
  const rawTabParam = searchParams.get('tab')
  const validTabIds = useMemo<Set<StudentTab>>(
    () => new Set<StudentTab>(['exams', 'mains', 'materials', 'batches', 'pyqs', 'performance']),
    [],
  )
  const [tab, setTabState] = useState<StudentTab>(() =>
    rawTabParam && validTabIds.has(rawTabParam as StudentTab) ? (rawTabParam as StudentTab) : 'exams',
  )

  useEffect(() => {
    if (rawTabParam && validTabIds.has(rawTabParam as StudentTab) && rawTabParam !== tab) {
      setTabState(rawTabParam as StudentTab)
    } else if (!rawTabParam && tab !== 'exams') {
      setTabState('exams')
    }
  }, [rawTabParam, validTabIds, tab])

  const setTab = useCallback(
    (nextTab: StudentTab) => {
      setTabState(nextTab)
      setSearchParams({ tab: nextTab }, { replace: true })
    },
    [setSearchParams],
  )
  const [batchAccessTick] = useState(0)
  const [openAddBatch, setOpenAddBatch] = useState(false)

  const studentBatches = useMemo(() => {
    void batchAccessTick
    return isIndividual
      ? []
      : batchAccessService.getForStudent({
          userId: user?.id,
          email: user?.email,
          scopes,
          orgId: user?.organization?.id,
          orgName: user?.organization?.display_name || user?.organization?.name,
        })
  }, [
    batchAccessTick,
    isIndividual,
    user?.id,
    user?.email,
    scopes,
    user?.organization?.id,
    user?.organization?.display_name,
    user?.organization?.name,
  ])
  const [exams, setExams] = useState<PrelimsExam[]>(() => dashboardService.getPrelimsExams())
  const [attempts, setAttempts] = useState<PrelimsAttemptRecord[]>(() =>
    dashboardService.getStudentAttemptHistory(),
  )
  const [materials, setMaterials] = useState<StudyMaterialItem[]>(() => dashboardService.getStudyMaterials())
  useEffect(() => { materialService.listMaterials().then((list) => setMaterials(list)).catch(() => {}) }, [])
  const [completedMatIds, setCompletedMatIds] = useState<string[]>(() =>
    dashboardService.getCompletedMaterialIds(),
  )
  const [studentNotes, setStudentNotes] = useState<Record<string, string>>(() =>
    dashboardService.getStudentNotes(),
  )
  const [goal, setGoal] = useState<StudentStudyGoal>(() => dashboardService.getStudentGoal())
  const [goalSaved, setGoalSaved] = useState(false)

  const [examFilter, setExamFilter] = useState<'all' | 'available' | 'completed'>('all')
  const [materialSearch, setMaterialSearch] = useState('')
  const [activeMaterial, setActiveMaterial] = useState<StudyMaterialItem | null>(null)
  const [noteDraft, setNoteDraft] = useState('')
  const [noteSaved, setNoteSaved] = useState(false)

  // Prelims exam runner
  const [activeExam, setActiveExam] = useState<PrelimsExam | null>(null)
  const [questionIndex, setQuestionIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [flaggedIds, setFlaggedIds] = useState<Set<string>>(new Set())
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [result, setResult] = useState<PrelimsAttemptResult | null>(null)

  function startExam(exam: PrelimsExam) {
    if (exam.questions.length === 0) return
    setActiveExam(exam)
    setQuestionIndex(0)
    setAnswers({})
    setFlaggedIds(new Set())
    setSecondsLeft(exam.durationMinutes * 60)
    setResult(null)
  }

  const submitExam = useCallback(
    (exam: PrelimsExam, currentAnswers: Record<string, number>) => {
      const scored = scorePrelimsAttempt(
        exam.questions,
        currentAnswers,
        exam.marksPerQuestion,
        exam.negativeMark,
      )
      setResult(scored)
      setExams(
        dashboardService.recordPrelimsScore(exam.id, {
          score: scored.score,
          maxScore: scored.maxScore,
          accuracyPercent: scored.accuracyPercent,
        }),
      )

      const bySubject = new Map<string, { correct: number; attempted: number }>()
      for (const q of exam.questions) {
        const chosen = currentAnswers[q.id]
        if (chosen === undefined) continue
        const stat = bySubject.get(q.subject) ?? { correct: 0, attempted: 0 }
        stat.attempted += 1
        if (chosen === q.correctIndex) stat.correct += 1
        bySubject.set(q.subject, stat)
      }

      const record: PrelimsAttemptRecord = {
        id: `att-${Date.now()}`,
        examId: exam.id,
        examTitle: exam.title,
        submittedAt: new Date().toLocaleString(),
        score: scored.score,
        maxScore: scored.maxScore,
        accuracyPercent: scored.accuracyPercent,
        subjectResults: Array.from(bySubject.entries()).map(([subject, s]) => ({
          subject,
          ...s,
        })),
      }
      setAttempts(dashboardService.recordPrelimsAttempt(record))
    },
    [],
  )

  useEffect(() => {
    if (!activeExam || result) return
    if (secondsLeft <= 0) {
      submitExam(activeExam, answers)
      return
    }
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [activeExam, result, secondsLeft, answers, submitExam])

  const filteredExams = useMemo(
    () =>
      exams.filter((exam) => {
        if (examFilter === 'all') return true
        if (examFilter === 'available') return exam.status === 'available'
        return exam.status === 'completed'
      }),
    [exams, examFilter],
  )

  const filteredMaterials = useMemo(() => {
    const q = materialSearch.trim().toLowerCase()
    if (!q) return materials
    return materials.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.subject.toLowerCase().includes(q) ||
        m.summary.toLowerCase().includes(q),
    )
  }, [materials, materialSearch])

  const subjectStats = useMemo(() => computeSubjectAccuracy(attempts), [attempts])

  function openMaterial(item: StudyMaterialItem) {
    setActiveMaterial(item)
    setNoteDraft(studentNotes[item.id] ?? '')
    setNoteSaved(false)
  }

  function handleSaveNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activeMaterial) return
    setStudentNotes(dashboardService.saveStudentNote(activeMaterial.id, noteDraft))
    setNoteSaved(true)
  }

  function handleSaveGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const clean: StudentStudyGoal = {
      targetExam: goal.targetExam.trim() || 'UPSC Civil Services Prelims',
      dailyMinutes: Math.max(15, Number(goal.dailyMinutes) || 60),
    }
    setGoal(dashboardService.saveStudentGoal(clean))
    setGoalSaved(true)
  }

  const completedExams = exams.filter((e) => e.status === 'completed' && e.lastScore)
  const avgAccuracy =
    attempts.length > 0
      ? Math.round(attempts.reduce((sum, a) => sum + a.accuracyPercent, 0) / attempts.length)
      : completedExams.length > 0
        ? Math.round(
            completedExams.reduce((sum, e) => sum + (e.lastScore?.accuracyPercent ?? 0), 0) /
              completedExams.length,
          )
        : null

  const initials = (user?.full_name || 'S')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')

  const displayTarget = user?.profile?.target_exam
    ? `${user.profile.target_exam}${user.profile.target_year ? ` ${user.profile.target_year}` : ''}`
    : goal.targetExam

  const tabs: Array<{ id: StudentTab; label: string; count?: number }> = [
    { id: 'exams', label: 'Prelims Exams', count: exams.length },
    ...(canTakePrelims ? [{ id: 'mains' as const, label: 'Mains & Uploads' }] : []),
    ...(canViewMaterials
      ? [{ id: 'materials' as const, label: 'Study Material', count: materials.length }]
      : []),
    ...(!isIndividual
      ? [{ id: 'batches' as const, label: 'My Batches', count: studentBatches.length }]
      : []),
    ...(canTakePrelims || canViewMaterials ? [{ id: 'pyqs' as const, label: 'PYQ Archive' }] : []),
    { id: 'performance', label: 'Performance', count: attempts.length },
  ]

  const currentQuestion = activeExam ? activeExam.questions[questionIndex] : null

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <WorkspaceHeader
        initials={initials || 'ST'}
        title={user?.full_name || 'Learner'}
        subtitle={`${user?.organization?.display_name || user?.organization?.name || 'Individual Learner'} · Target: ${displayTarget}`}
        meta={[
          { label: 'Available prelims', value: exams.filter((e) => e.status === 'available').length },
          { label: 'Completed attempts', value: attempts.length || completedExams.length },
          { label: 'Average accuracy', value: avgAccuracy !== null ? `${avgAccuracy}%` : '—' },
          {
            label: 'Attendance',
            value:
              attendanceSummary.totalSessions > 0
                ? `${attendanceSummary.attendanceRate}% (${attendanceSummary.present}/${attendanceSummary.totalSessions})`
                : '—',
          },
        ]}
      />

      {!isIndividual && tab !== 'batches' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-foreground-strong">Active batch access:</span>
            {studentBatches.length === 0 ? (
              <span className="text-muted">No batch assigned yet</span>
            ) : (
              studentBatches.map((batch) => (
                <span
                  key={batch.batchId}
                  className="inline-flex items-center rounded-md border border-border bg-surface px-2.5 py-1 font-medium text-foreground"
                >
                  {batch.batchName}
                </span>
              ))
            )}
          </div>
          <div className="flex items-center gap-2.5">

            <button
              type="button"
              onClick={() => {
                setOpenAddBatch(false)
                setTab('batches')
              }}
              className="font-semibold text-primary hover:underline"
            >
              View batches &amp; faculty
            </button>
          </div>
        </div>
      )}

      {ceilingTier === 'empty' && (
        <CeilingNotice
          rights={rights}
          subjects={subjects}
          screenTitle="Learner workspace"
          showModuleBreakdown={false}
        />
      )}

      {ceilingTier !== 'empty' && (
        <>
          <WorkspaceTabs
            tabs={tabs}
            active={tab}
            onChange={(nextTab) => {
              if (nextTab !== 'batches') setOpenAddBatch(false)
              setTab(nextTab)
            }}
          />

          {tab === 'exams' && (
            <div className="space-y-6">
              <Card className="space-y-4">
                <SectionHeader
                  title="Prelims test series"
                  description="Objective timed mock papers with negative marking and instant explanations."
                  action={
                    <div className="flex items-center gap-1 rounded-md border border-border bg-surface p-1">
                      {(['all', 'available', 'completed'] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setExamFilter(f)}
                          className={`rounded px-2.5 py-1 text-xs font-medium capitalize ${
                            examFilter === f
                              ? 'bg-primary text-primary-foreground'
                              : 'text-muted hover:text-foreground'
                          }`}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  }
                />

                {!canTakePrelims ? (
                  <AsyncState state="forbidden" description="Your account does not hold tests.view." />
                ) : filteredExams.length === 0 ? (
                  <AsyncState
                    state="empty"
                    title="No exams in this view"
                    description="Switch filters to see available or completed exams."
                  />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Exam</TableHead>
                        <TableHead>Format</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredExams.map((exam) => (
                        <TableRow key={exam.id}>
                          <TableCell>
                            <p className="font-medium text-foreground-strong">{exam.title}</p>
                            <p className="text-xs text-muted">
                              {exam.subject} · {exam.questions.length} Qs · {exam.scheduledFor}
                            </p>
                          </TableCell>
                          <TableCell className="text-xs text-muted">
                            {exam.durationMinutes} min · +{exam.marksPerQuestion} / −{exam.negativeMark}
                          </TableCell>
                          <TableCell>
                            {exam.status === 'completed' && exam.lastScore ? (
                              <StatusPill tone="active">
                                {exam.lastScore.score} / {exam.lastScore.maxScore}
                              </StatusPill>
                            ) : exam.status === 'available' ? (
                              <StatusPill tone="warning">Available</StatusPill>
                            ) : (
                              <StatusPill tone="neutral">Scheduled</StatusPill>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              variant={exam.status === 'available' ? 'primary' : 'outline'}
                              disabled={exam.questions.length === 0}
                              onClick={() => startExam(exam)}
                            >
                              {exam.status === 'completed'
                                ? 'Reattempt'
                                : exam.status === 'available'
                                  ? 'Start test'
                                  : 'Scheduled'}
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </Card>

              {attempts.length > 0 && (
                <Card className="space-y-3">
                  <SectionHeader title="Recent attempt history" />
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Exam</TableHead>
                        <TableHead>Submitted</TableHead>
                        <TableHead>Score</TableHead>
                        <TableHead>Accuracy</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {attempts.slice(0, 6).map((a) => (
                        <TableRow key={a.id}>
                          <TableCell className="font-medium text-foreground-strong">
                            {a.examTitle}
                          </TableCell>
                          <TableCell className="text-xs text-muted">{a.submittedAt}</TableCell>
                          <TableCell className="tabular-nums text-xs">
                            {a.score} / {a.maxScore}
                          </TableCell>
                          <TableCell>
                            <StatusPill tone={a.accuracyPercent >= 70 ? 'active' : 'warning'}>
                              {a.accuracyPercent}%
                            </StatusPill>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Card>
              )}
            </div>
          )}

          {tab === 'mains' && canTakePrelims && <MainsExamWorkspace canManage={false} />}

          {tab === 'batches' && (
            <Card className="space-y-4">
              <SectionHeader
                title="My enrolled classes & batches"
                description="Cohort schedule, assigned subjects, and teaching faculty."
              />
              {isIndividual || studentBatches.length === 0 ? (
                <AsyncState
                  state="empty"
                  title="No classes assigned yet"
                  description={
                    isIndividual
                      ? 'Batches are available for students enrolled in an organization.'
                      : openAddBatch
                        ? 'Contact your organization administrator to enroll in a cohort.'
                        : 'Once enrolled in a batch, your subjects and teachers appear here.'
                  }
                />
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {studentBatches.map((b) => {
                    const subjectsList = Array.from(
                      new Set(b.faculty.flatMap((f) => f.subjects ?? [])),
                    )
                    const teachersList = b.faculty.map((f) => f.fullName)
                    return (
                      <div
                        key={b.batchId}
                        className="space-y-2 rounded-lg border border-border bg-surface p-4"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-foreground-strong">
                              {b.batchName}
                            </p>
                            <p className="text-xs text-muted">
                              {b.departmentName || 'General Cohort'}
                            </p>
                          </div>
                          <StatusPill tone="active">Enrolled</StatusPill>
                        </div>
                        {subjectsList.length > 0 && (
                          <p className="text-xs text-foreground">
                            <span className="font-semibold">Subjects:</span>{' '}
                            {subjectsList.join(', ')}
                          </p>
                        )}
                        {teachersList.length > 0 && (
                          <p className="text-xs text-muted">
                            <span className="font-semibold text-foreground">Faculty:</span>{' '}
                            {teachersList.join(', ')}
                          </p>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </Card>
          )}

          {tab === 'pyqs' && (canTakePrelims || canViewMaterials) && <PyqExplorer compact />}

          {tab === 'materials' && canViewMaterials && (
            <Card className="space-y-4">
              <SectionHeader
                title="Study material PDFs & personal notes"
                description="Open PDF booklets, download for offline revision, and keep notes per topic."
              />
              <Input
                value={materialSearch}
                onChange={(e) => setMaterialSearch(e.target.value)}
                placeholder="Search PDFs by title or subject..."
                aria-label="Filter study material"
                className="max-w-sm h-9 text-xs"
              />
              <div className="grid gap-4 md:grid-cols-2">
                {filteredMaterials.map((item) => {
                  const isDone = completedMatIds.includes(item.id)
                  const hasNote = Boolean(studentNotes[item.id]?.trim())
                  return (
                    <div key={item.id} className="flex flex-col justify-between rounded-lg border border-border bg-surface p-4">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-primary">{item.subject}</span>
                          <div className="flex items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 rounded bg-rose-500/10 px-1.5 py-0.5 text-[11px] font-semibold text-rose-700">
                              <FileText size={11} aria-hidden="true" />
                              PDF {'\u00b7'} {item.pages}p
                            </span>
                            {isDone && <StatusPill tone="active">Completed</StatusPill>}
                          </div>
                        </div>
                        <h3 className="mt-1.5 text-sm font-semibold text-foreground-strong">{item.title}</h3>
                        <p className="mt-1 text-xs text-muted">{item.summary}</p>
                        {item.pdfFileName && (
                          <p className="mt-2 truncate font-mono text-[11px] text-muted">
                            {item.pdfFileName}
                            {item.pdfSizeBytes ? ` (${formatFileSize(item.pdfSizeBytes)})` : ''}
                          </p>
                        )}
                      </div>
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button variant="outline" size="sm" onClick={() => openMaterial(item)}>
                            <BookOpen size={13} className="mr-1.5" />
                            {hasNote ? 'Read PDF & notes' : 'Open PDF'}
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => materialService.downloadMaterialPdf(item)}>
                            <Download size={13} className="mr-1" />
                            Download
                          </Button>
                        </div>
                        <Button variant="ghost" size="sm" onClick={() => setCompletedMatIds(dashboardService.toggleMaterialCompleted(item.id))}>
                          <CheckCircle2 size={14} className="mr-1" />
                          {isDone ? 'Mark unread' : 'Mark done'}
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </Card>
          )}

          {tab === 'performance' && (
            <div className="grid gap-6 lg:grid-cols-3">
              <Card className="space-y-4 lg:col-span-2">
                <SectionHeader
                  title="Subject accuracy"
                  description="Calculated live from your submitted Prelims attempts, weakest subject first."
                />
                {subjectStats.length === 0 ? (
                  <AsyncState
                    state="empty"
                    title="No performance data yet"
                    description="Complete a Prelims paper to see subject-level accuracy."
                  />
                ) : (
                  <div className="space-y-3.5">
                    {subjectStats.map((stat) => (
                      <div key={stat.subject}>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-foreground-strong">{stat.subject}</span>
                          <span className="tabular-nums text-muted">
                            {stat.correct}/{stat.attempted} ({stat.accuracyPercent}%)
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-border">
                          <div
                            className="h-full rounded-full bg-primary transition-all"
                            style={{ width: `${stat.accuracyPercent}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {!isIndividual && (
                  <div className="border-t border-border pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <CalendarCheck2 size={16} className="text-primary" />
                        <div>
                          <p className="text-sm font-semibold text-foreground-strong">
                            Cohort Attendance: {attendanceSummary.attendanceRate}%
                          </p>
                          <p className="text-xs text-muted">
                            {attendanceSummary.present} present · {attendanceSummary.late} late ·{' '}
                            {attendanceSummary.absent} absent across {attendanceSummary.totalSessions} sessions
                          </p>
                        </div>
                      </div>
                      <Link
                        to={ACADEMY_ROUTES.SETTINGS}
                        className="text-xs font-semibold text-primary hover:underline"
                      >
                        View full attendance in Profile →
                      </Link>
                    </div>
                  </div>
                )}
              </Card>

              <Card>
                <form onSubmit={handleSaveGoal} className="space-y-4">
                  <SectionHeader title="Study preferences" description="Editable personal target." />
                  {goalSaved && <Alert variant="success">Study goal saved.</Alert>}
                  <FormField label="Target exam" htmlFor="st-target">
                    <Input
                      id="st-target"
                      value={goal.targetExam}
                      onChange={(e) => {
                        setGoalSaved(false)
                        setGoal((g) => ({ ...g, targetExam: e.target.value }))
                      }}
                    />
                  </FormField>
                  <FormField label="Daily study goal (minutes)" htmlFor="st-mins">
                    <Input
                      id="st-mins"
                      type="number"
                      min={15}
                      max={600}
                      value={goal.dailyMinutes}
                      onChange={(e) => {
                        setGoalSaved(false)
                        setGoal((g) => ({ ...g, dailyMinutes: Number(e.target.value) }))
                      }}
                    />
                  </FormField>
                  <Button type="submit" size="sm" className="w-full">
                    Save preferences
                  </Button>
                </form>
              </Card>
            </div>
          )}
        </>
      )}

      {/* Prelims Exam Simulator Dialog */}
      <Dialog
        open={Boolean(activeExam)}
        onClose={() => setActiveExam(null)}
        title={activeExam?.title ?? 'Prelims exam'}
        className="max-w-4xl"
      >
        {activeExam && !result && currentQuestion && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface px-3 py-2 text-xs">
              <span className="font-medium text-foreground-strong">
                Question {questionIndex + 1} of {activeExam.questions.length} · {currentQuestion.subject}
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-primary">
                <Clock size={14} />
                {formatClock(secondsLeft)}
              </span>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
              <div className="space-y-4 md:col-span-2">
                <p className="text-sm font-medium leading-relaxed text-foreground-strong">
                  {currentQuestion.prompt}
                </p>

                <div className="space-y-2">
                  {currentQuestion.options.map((option, idx) => {
                    const selected = answers[currentQuestion.id] === idx
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [currentQuestion.id]: idx }))
                        }
                        className={`flex w-full items-center gap-3 rounded-md border px-3.5 py-2.5 text-left text-sm transition-colors ${
                          selected
                            ? 'border-primary bg-primary-soft/50 text-foreground-strong'
                            : 'border-border bg-card text-foreground hover:border-primary/50'
                        }`}
                      >
                        <span
                          className={`grid size-6 shrink-0 place-items-center rounded text-xs font-semibold ${
                            selected ? 'bg-primary text-primary-foreground' : 'bg-surface text-muted'
                          }`}
                        >
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span>{option}</span>
                      </button>
                    )
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setFlaggedIds((prev) => {
                          const next = new Set(prev)
                          if (next.has(currentQuestion.id)) next.delete(currentQuestion.id)
                          else next.add(currentQuestion.id)
                          return next
                        })
                      }
                    >
                      <Flag size={13} className="mr-1.5" />
                      {flaggedIds.has(currentQuestion.id) ? 'Unmark' : 'Mark review'}
                    </Button>
                    {answers[currentQuestion.id] !== undefined && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setAnswers((prev) => {
                            const next = { ...prev }
                            delete next[currentQuestion.id]
                            return next
                          })
                        }
                      >
                        Clear
                      </Button>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={questionIndex === 0}
                      onClick={() => setQuestionIndex((i) => Math.max(0, i - 1))}
                    >
                      Previous
                    </Button>
                    {questionIndex < activeExam.questions.length - 1 ? (
                      <Button size="sm" onClick={() => setQuestionIndex((i) => i + 1)}>
                        Next
                      </Button>
                    ) : (
                      <Button size="sm" onClick={() => submitExam(activeExam, answers)}>
                        Submit paper
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-3 rounded-md border border-border bg-surface p-3">
                <p className="text-xs font-semibold text-muted">Question palette</p>
                <div className="grid grid-cols-5 gap-1.5">
                  {activeExam.questions.map((q, idx) => {
                    const isAnswered = answers[q.id] !== undefined
                    const isFlagged = flaggedIds.has(q.id)
                    const isCurrent = idx === questionIndex
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setQuestionIndex(idx)}
                        className={`h-8 rounded text-xs font-semibold ${
                          isCurrent ? 'ring-2 ring-primary ring-offset-1' : ''
                        } ${
                          isAnswered
                            ? 'bg-primary text-primary-foreground'
                            : isFlagged
                              ? 'border border-amber-400 bg-amber-50 text-amber-900'
                              : 'border border-border bg-card text-muted'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    )
                  })}
                </div>
                <p className="text-[11px] text-muted">
                  Answered: {Object.keys(answers).length} / {activeExam.questions.length}
                </p>
              </div>
            </div>
          </div>
        )}

        {activeExam && result && (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <MetricCard label="Score" value={`${result.score} / ${result.maxScore}`} />
              <MetricCard label="Accuracy" value={`${result.accuracyPercent}%`} />
              <MetricCard
                label="Breakdown"
                value={`${result.correctCount}✓ · ${result.incorrectCount}✗ · ${result.unansweredCount}–`}
              />
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {activeExam.questions.map((q, idx) => {
                const chosen = answers[q.id]
                const isCorrect = chosen === q.correctIndex
                return (
                  <div key={q.id} className="rounded-md border border-border bg-surface p-3.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground-strong">
                        Question {idx + 1} · {q.subject}
                      </span>
                      <StatusPill
                        tone={isCorrect ? 'active' : chosen === undefined ? 'neutral' : 'warning'}
                      >
                        {isCorrect ? 'Correct' : chosen === undefined ? 'Skipped' : 'Incorrect'}
                      </StatusPill>
                    </div>
                    <p className="mt-2 text-sm text-foreground">{q.prompt}</p>
                    <p className="mt-2 font-medium text-foreground-strong">
                      Answer: {q.options[q.correctIndex]}
                    </p>
                    {q.explanation && <p className="mt-1 text-muted">{q.explanation}</p>}
                  </div>
                )
              })}
            </div>

            <div className="flex justify-end">
              <Button onClick={() => setActiveExam(null)}>Done</Button>
            </div>
          </div>
        )}
      </Dialog>

      {/* Study Material PDF Reader + Editable Personal Notes Dialog */}
      <Dialog
        open={Boolean(activeMaterial)}
        onClose={() => setActiveMaterial(null)}
        title={activeMaterial?.title ?? 'Study material PDF'}
        className="max-w-4xl"
      >
        {activeMaterial && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-primary">
                {activeMaterial.subject} {'\u00b7'} {activeMaterial.pages} pages
                {activeMaterial.pdfFileName ? ` \u00b7 ${activeMaterial.pdfFileName}` : ''}
              </p>
              <Button type="button" variant="outline" size="sm" onClick={() => materialService.downloadMaterialPdf(activeMaterial)}>
                <Download size={13} className="mr-1.5" />
                Download PDF
              </Button>
            </div>
            <p className="text-sm text-muted">{activeMaterial.summary}</p>
            <div className="overflow-hidden rounded-lg border border-border bg-surface">
              <iframe title={activeMaterial.title} src={materialService.resolvePdfUrl(activeMaterial)} className="h-[50vh] w-full bg-white" />
            </div>
            {activeMaterial.sections.length > 0 && (
              <div className="space-y-2 border-t border-border pt-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">Chapter Outline</p>
                {activeMaterial.sections.map((section, idx) => (
                  <div key={section} className="rounded-md border border-border bg-surface p-2.5 text-xs text-foreground">
                    <span className="font-semibold text-foreground-strong">{idx + 1}. </span>
                    {section}
                  </div>
                ))}
              </div>
            )}
            <form onSubmit={handleSaveNote} className="space-y-2 border-t border-border pt-3">
              <FormField label="My revision notes" htmlFor="st-mod-note">
                <textarea
                  id="st-mod-note"
                  rows={3}
                  value={noteDraft}
                  onChange={(e) => { setNoteSaved(false); setNoteDraft(e.target.value) }}
                  placeholder="Write personal key takeaways or weak points for this module..."
                  className="w-full rounded-md border border-border bg-surface-elevated px-3 py-2 text-sm text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/20"
                />
              </FormField>
              {noteSaved && <Alert variant="success">Revision notes saved.</Alert>}
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setActiveMaterial(null)}>Close</Button>
                <Button type="submit" size="sm">Save notes</Button>
              </div>
            </form>
          </div>
        )}
      </Dialog>
    </div>
  )
}