import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Plus, RefreshCw, Search, Trash2 } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { AsyncState } from '@/components/ui/AsyncState'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { CeilingNotice } from '@/components/ui/CeilingNotice'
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
import {
  SectionHeader,
  StatusPill,
  WorkspaceHeader,
  WorkspaceTabs,
} from '@/components/dashboard/DashboardPrimitives'
import { useAuth } from '@/contexts/useAuth'
import { getApiState, type ApiStateKind } from '@/lib/api-state'
import { getErrorMessage } from '@/lib/axios'
import { ACADEMY_ROUTES } from '@/lib/academy-routes'
import { ROUTES } from '@/lib/constants'
import {
  validateMainsEvaluation,
  validatePrelimsExamInput,
  validateStudyMaterialInput,
} from '@/lib/dashboard-view'
import { getCeilingTier, RIGHTS } from '@/lib/rights'
import { dashboardService } from '@/services/dashboard.service'
import type {
  FacultyOverviewData,
  MainsDifficulty,
  MainsSubmission,
  PrelimsExam,
  PrelimsQuestion,
  StudyMaterialItem,
} from '@/types/dashboard'

type FacultyTab = 'mains' | 'prelims' | 'materials' | 'cohorts'

function emptyQuestion(subject: string): PrelimsQuestion {
  return {
    id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    subject: subject || 'General Studies',
    prompt: '',
    options: ['', '', '', ''],
    correctIndex: 0,
    explanation: '',
  }
}

export function FacultyDashboard() {
  const { user, subjects, hasRight } = useAuth()
  const rights = useMemo(() => user?.rights ?? [], [user?.rights])
  const ceilingTier = getCeilingTier(rights, { subjects })

  const canPublishTests = hasRight(RIGHTS.TESTS_PUBLISH)
  const canEvaluate = canPublishTests || hasRight(RIGHTS.TESTS_VIEW)
  const canViewMaterials = hasRight(RIGHTS.MATERIAL_VIEW) || canPublishTests
  const canViewBatches = hasRight(RIGHTS.BATCHES_VIEW)

  const [tab, setTab] = useState<FacultyTab>('mains')
  const [data, setData] = useState<FacultyOverviewData | null>(null)
  const [prelimsExams, setPrelimsExams] = useState<PrelimsExam[]>(() =>
    dashboardService.getPrelimsExams(),
  )
  const [materials, setMaterials] = useState<StudyMaterialItem[]>(() =>
    dashboardService.getStudyMaterials(),
  )
  const [state, setState] = useState<ApiStateKind | 'ready'>('loading')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // Mains filters + evaluation modal
  const [mainsFilter, setMainsFilter] = useState<'all' | 'pending' | 'graded'>('all')
  const [mainsSearch, setMainsSearch] = useState('')
  const [activeSubmission, setActiveSubmission] = useState<MainsSubmission | null>(null)
  const [isNewSubmission, setIsNewSubmission] = useState(false)
  const [studentName, setStudentName] = useState('')
  const [batchName, setBatchName] = useState('')
  const [paperTitle, setPaperTitle] = useState('')
  const [answerSheetRef, setAnswerSheetRef] = useState('')
  const [answerKeyRef, setAnswerKeyRef] = useState('')
  const [difficulty, setDifficulty] = useState<MainsDifficulty | ''>('')
  const [marksInput, setMarksInput] = useState('')
  const [feedback, setFeedback] = useState('')
  const [mainsErrors, setMainsErrors] = useState<Record<string, string>>({})

  // Prelims Builder modal
  const [examModalOpen, setExamModalOpen] = useState(false)
  const [editingExamId, setEditingExamId] = useState<string | null>(null)
  const [examTitle, setExamTitle] = useState('')
  const [examSubject, setExamSubject] = useState('')
  const [examDuration, setExamDuration] = useState('15')
  const [examMarks, setExamMarks] = useState('2')
  const [examNegMark, setExamNegMark] = useState('0.66')
  const [examStatus, setExamStatus] = useState<'available' | 'upcoming'>('available')
  const [examQuestions, setExamQuestions] = useState<PrelimsQuestion[]>([])
  const [examErrors, setExamErrors] = useState<Record<string, string>>({})

  // Study Material modal
  const [matModalOpen, setMatModalOpen] = useState(false)
  const [editingMatId, setEditingMatId] = useState<string | null>(null)
  const [matTitle, setMatTitle] = useState('')
  const [matSubject, setMatSubject] = useState('')
  const [matPages, setMatPages] = useState('15')
  const [matSummary, setMatSummary] = useState('')
  const [matSectionsText, setMatSectionsText] = useState('')
  const [matErrors, setMatErrors] = useState<Record<string, string>>({})

  const load = useCallback(async () => {
    setState('loading')
    setError(null)
    try {
      const overview = await dashboardService.loadFacultyOverview(rights)
      setData(overview)
      setPrelimsExams(dashboardService.getPrelimsExams())
      setMaterials(dashboardService.getStudyMaterials())
      setState('ready')
    } catch (err) {
      const apiState = getApiState(err)
      setState(apiState)
      if (apiState !== 'forbidden') {
        setError(getErrorMessage(err, 'Failed to load faculty workspace.'))
      }
    }
  }, [rights])

  useEffect(() => {
    if (ceilingTier === 'empty') {
      setState('ready')
      return
    }
    void load()
  }, [ceilingTier, load])

  const submissions = useMemo(() => data?.submissions ?? [], [data?.submissions])
  const batches = useMemo(() => data?.batches ?? [], [data?.batches])

  const filteredSubmissions = useMemo(() => {
    const q = mainsSearch.trim().toLowerCase()
    return submissions.filter((item) => {
      const matchesStatus = mainsFilter === 'all' || item.status === mainsFilter
      const matchesQuery =
        !q ||
        item.studentName.toLowerCase().includes(q) ||
        item.paperTitle.toLowerCase().includes(q) ||
        item.batchName.toLowerCase().includes(q)
      return matchesStatus && matchesQuery
    })
  }, [submissions, mainsFilter, mainsSearch])

  function openNewSubmission() {
    setIsNewSubmission(true)
    setActiveSubmission({
      id: `sub-${Date.now()}`,
      studentName: '',
      batchName: batches[0]?.name ?? 'General Batch',
      paperTitle: '',
      submittedAt: 'Just now',
      maxMarks: 100,
      answerSheetRef: '',
      answerSheetExcerpt: 'Uploaded candidate answer script.',
      answerKeyRef: '',
      difficulty: '',
      status: 'pending',
      awardedMarks: null,
      feedback: '',
    })
    setStudentName('')
    setBatchName(batches[0]?.name ?? 'General Batch')
    setPaperTitle('')
    setAnswerSheetRef('')
    setAnswerKeyRef('')
    setDifficulty('')
    setMarksInput('')
    setFeedback('')
    setMainsErrors({})
  }

  function openEvaluation(submission: MainsSubmission) {
    setIsNewSubmission(false)
    setActiveSubmission(submission)
    setStudentName(submission.studentName)
    setBatchName(submission.batchName)
    setPaperTitle(submission.paperTitle)
    setAnswerSheetRef(submission.answerSheetRef)
    setAnswerKeyRef(submission.answerKeyRef)
    setDifficulty(submission.difficulty)
    setMarksInput(submission.awardedMarks !== null ? String(submission.awardedMarks) : '')
    setFeedback(submission.feedback)
    setMainsErrors({})
  }

  function handleSaveEvaluation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activeSubmission) return

    const parsedMarks = marksInput.trim() === '' ? null : Number(marksInput)
    const validationErrors = validateMainsEvaluation({
      answerSheetRef,
      answerKeyRef,
      difficulty,
      awardedMarks: parsedMarks,
      maxMarks: activeSubmission.maxMarks,
    })
    if (isNewSubmission && !studentName.trim()) {
      validationErrors.studentName = 'Candidate name is required.'
    }
    if (isNewSubmission && !paperTitle.trim()) {
      validationErrors.paperTitle = 'Paper title is required.'
    }
    if (Object.keys(validationErrors).length > 0) {
      setMainsErrors(validationErrors)
      return
    }

    const updated: MainsSubmission = {
      ...activeSubmission,
      studentName: studentName.trim() || activeSubmission.studentName,
      batchName: batchName.trim() || activeSubmission.batchName,
      paperTitle: paperTitle.trim() || activeSubmission.paperTitle,
      answerSheetRef: answerSheetRef.trim(),
      answerKeyRef: answerKeyRef.trim(),
      difficulty,
      awardedMarks: parsedMarks,
      feedback: feedback.trim(),
      status: 'graded',
    }

    const nextSubmissions = isNewSubmission
      ? dashboardService.createMainsSubmission(updated)
      : dashboardService.saveMainsSubmission(updated)
    setData((current) => (current ? { ...current, submissions: nextSubmissions } : current))
    setActiveSubmission(null)
    setNotice(`Evaluation saved for ${updated.studentName} (${updated.awardedMarks}/${updated.maxMarks}).`)
  }

  function openNewExam() {
    setEditingExamId(null)
    setExamTitle('')
    setExamSubject('General Studies I')
    setExamDuration('15')
    setExamMarks('2')
    setExamNegMark('0.66')
    setExamStatus('available')
    setExamQuestions([emptyQuestion('General Studies I')])
    setExamErrors({})
    setExamModalOpen(true)
  }

  function openEditExam(exam: PrelimsExam) {
    setEditingExamId(exam.id)
    setExamTitle(exam.title)
    setExamSubject(exam.subject)
    setExamDuration(String(exam.durationMinutes))
    setExamMarks(String(exam.marksPerQuestion))
    setExamNegMark(String(exam.negativeMark))
    setExamStatus(exam.status === 'upcoming' ? 'upcoming' : 'available')
    setExamQuestions(exam.questions.length > 0 ? exam.questions : [emptyQuestion(exam.subject)])
    setExamErrors({})
    setExamModalOpen(true)
  }

  function handleSaveExam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const input = {
      title: examTitle,
      subject: examSubject,
      durationMinutes: Number(examDuration),
      marksPerQuestion: Number(examMarks),
      negativeMark: Number(examNegMark),
      scheduledFor: examStatus === 'available' ? 'Open now' : 'Scheduled',
      status: examStatus,
      questions: examQuestions,
    }
    const validationErrors = validatePrelimsExamInput(input)
    if (Object.keys(validationErrors).length > 0) {
      setExamErrors(validationErrors)
      return
    }

    const saved: PrelimsExam = {
      id: editingExamId ?? `prelims-${Date.now()}`,
      title: input.title.trim(),
      subject: input.subject.trim(),
      durationMinutes: input.durationMinutes,
      marksPerQuestion: input.marksPerQuestion,
      negativeMark: input.negativeMark,
      scheduledFor: input.scheduledFor,
      status: input.status,
      questions: input.questions.map((q) => ({
        ...q,
        prompt: q.prompt.trim(),
        subject: q.subject.trim() || input.subject.trim(),
        options: q.options.map((o) => o.trim()),
        explanation: q.explanation.trim(),
      })),
    }

    setPrelimsExams(dashboardService.savePrelimsExam(saved))
    setExamModalOpen(false)
    setNotice(`Prelims exam "${saved.title}" saved and synced to learners.`)
  }

  function openNewMaterial() {
    setEditingMatId(null)
    setMatTitle('')
    setMatSubject('Indian Polity')
    setMatPages('12')
    setMatSummary('')
    setMatSectionsText('')
    setMatErrors({})
    setMatModalOpen(true)
  }

  function openEditMaterial(item: StudyMaterialItem) {
    setEditingMatId(item.id)
    setMatTitle(item.title)
    setMatSubject(item.subject)
    setMatPages(String(item.pages))
    setMatSummary(item.summary)
    setMatSectionsText(item.sections.join('\n'))
    setMatErrors({})
    setMatModalOpen(true)
  }

  function handleSaveMaterial(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const sections = matSectionsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)

    const validationErrors = validateStudyMaterialInput({
      title: matTitle,
      subject: matSubject,
      pages: Number(matPages),
      summary: matSummary,
      sections,
    })
    if (Object.keys(validationErrors).length > 0) {
      setMatErrors(validationErrors)
      return
    }

    const saved: StudyMaterialItem = {
      id: editingMatId ?? `mat-${Date.now()}`,
      title: matTitle.trim(),
      subject: matSubject.trim(),
      pages: Number(matPages),
      updatedAt: 'Updated today',
      summary: matSummary.trim(),
      sections,
    }
    setMaterials(dashboardService.saveStudyMaterial(saved))
    setMatModalOpen(false)
    setNotice(`Study material "${saved.title}" saved and synced to learners.`)
  }

  if (state === 'loading') return <AsyncState state="loading" />
  if (state === 'forbidden') return <AsyncState state="forbidden" />

  const pendingCount = submissions.filter((s) => s.status === 'pending').length
  const activeBatches = batches.filter((b) => b.is_active)

  const tabs: Array<{ id: FacultyTab; label: string; count?: number }> = [
    { id: 'mains', label: 'Mains Evaluation', count: pendingCount },
    ...(canPublishTests
      ? [{ id: 'prelims' as const, label: 'Prelims Builder', count: prelimsExams.length }]
      : []),
    ...(canViewMaterials
      ? [{ id: 'materials' as const, label: 'Study Materials', count: materials.length }]
      : []),
    ...(canViewBatches
      ? [{ id: 'cohorts' as const, label: 'Cohorts', count: activeBatches.length }]
      : []),
  ]

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <WorkspaceHeader
        initials="FE"
        title={user?.full_name || 'Faculty Workspace'}
        subtitle="Evaluate Mains scripts, author Prelims drills, and publish syllabus notes."
        meta={[
          { label: 'Pending Mains', value: pendingCount },
          { label: 'Prelims papers', value: prelimsExams.length },
          { label: 'Study notes', value: materials.length },
          { label: 'Active cohorts', value: canViewBatches ? activeBatches.length : '—' },
        ]}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => void load()}>
              <RefreshCw size={14} className="mr-1.5" />
              Refresh
            </Button>
            {canEvaluate && (
              <Button variant="outline" size="sm" onClick={openNewSubmission}>
                <Plus size={14} className="mr-1.5" />
                Validate Script
              </Button>
            )}
            {canPublishTests && (
              <Button size="sm" onClick={openNewExam}>
                <Plus size={14} className="mr-1.5" />
                New Prelims Exam
              </Button>
            )}
          </>
        }
      />

      {notice && <Alert variant="success">{notice}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      {ceilingTier !== 'full' && (
        <CeilingNotice
          rights={rights}
          subjects={subjects}
          screenTitle="Faculty workspace"
          showModuleBreakdown={ceilingTier === 'limited'}
        />
      )}

      {ceilingTier !== 'empty' && (
        <>
          <WorkspaceTabs tabs={tabs} active={tab} onChange={setTab} />

          {tab === 'mains' && (
            <Card className="space-y-4">
              <SectionHeader
                title="Mains evaluation queue"
                description="Answer sheet and difficulty are required to validate; answer key is optional."
                action={
                  <Link
                    to={`${ACADEMY_ROUTES.EXAMS}?tab=mains`}
                    className="inline-flex h-8 items-center rounded-md border border-primary/30 bg-primary-soft px-3 text-xs font-semibold text-primary-dark hover:bg-primary hover:text-primary-foreground"
                  >
                    Open Mains Papers &amp; Uploads
                  </Link>
                }
              />

              {!canEvaluate ? (
                <AsyncState state="forbidden" description="You do not hold evaluation rights." />
              ) : (
                <>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="relative w-full sm:max-w-xs">
                      <Search
                        size={14}
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                      />
                      <Input
                        value={mainsSearch}
                        onChange={(e) => setMainsSearch(e.target.value)}
                        placeholder="Search candidate or paper..."
                        aria-label="Search submissions"
                        className="h-9 pl-8 text-xs"
                      />
                    </div>
                    <div className="flex items-center gap-1 rounded-md border border-border bg-surface p-1">
                      {(['all', 'pending', 'graded'] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setMainsFilter(f)}
                          className={`rounded px-2.5 py-1 text-xs font-medium capitalize ${
                            mainsFilter === f
                              ? 'bg-primary text-primary-foreground'
                              : 'text-muted hover:text-foreground'
                          }`}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredSubmissions.length === 0 ? (
                    <AsyncState state="empty" title="No scripts" description="No Mains submissions match." />
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Candidate</TableHead>
                          <TableHead>Paper</TableHead>
                          <TableHead>Difficulty</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="text-right">Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredSubmissions.map((item) => (
                          <TableRow key={item.id}>
                            <TableCell>
                              <p className="font-medium text-foreground-strong">{item.studentName}</p>
                              <p className="text-xs text-muted">{item.batchName}</p>
                            </TableCell>
                            <TableCell>
                              <p className="text-sm text-foreground">{item.paperTitle}</p>
                              <p className="text-xs text-muted">{item.submittedAt}</p>
                            </TableCell>
                            <TableCell className="capitalize text-xs text-muted">
                              {item.difficulty || '—'}
                            </TableCell>
                            <TableCell>
                              <StatusPill tone={item.status === 'graded' ? 'active' : 'warning'}>
                                {item.status === 'graded'
                                  ? `${item.awardedMarks}/${item.maxMarks}`
                                  : 'Pending'}
                              </StatusPill>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                variant={item.status === 'pending' ? 'primary' : 'outline'}
                                size="sm"
                                onClick={() => openEvaluation(item)}
                              >
                                {item.status === 'pending' ? 'Evaluate' : 'Edit'}
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </>
              )}
            </Card>
          )}

          {tab === 'prelims' && canPublishTests && (
            <Card className="space-y-4">
              <SectionHeader
                title="Prelims exams"
                description="Create or edit objective exams. Published exams appear immediately for students."
                action={
                  <Button size="sm" onClick={openNewExam}>
                    <Plus size={14} className="mr-1.5" />
                    Create exam
                  </Button>
                }
              />
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Format</TableHead>
                    <TableHead>Questions</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {prelimsExams.map((exam) => (
                    <TableRow key={exam.id}>
                      <TableCell>
                        <p className="font-medium text-foreground-strong">{exam.title}</p>
                        <p className="text-xs text-muted">{exam.subject}</p>
                      </TableCell>
                      <TableCell className="text-xs text-muted">
                        {exam.durationMinutes} min · +{exam.marksPerQuestion} / −{exam.negativeMark}
                      </TableCell>
                      <TableCell className="tabular-nums text-xs">{exam.questions.length}</TableCell>
                      <TableCell>
                        <StatusPill tone={exam.status === 'upcoming' ? 'neutral' : 'active'}>
                          {exam.status === 'upcoming' ? 'Scheduled' : 'Published'}
                        </StatusPill>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1.5">
                          <Button variant="outline" size="sm" onClick={() => openEditExam(exam)}>
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Delete ${exam.title}`}
                            onClick={() => {
                              setPrelimsExams(dashboardService.deletePrelimsExam(exam.id))
                              setNotice(`Removed exam "${exam.title}".`)
                            }}
                          >
                            <Trash2 size={14} className="text-danger" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}

          {tab === 'materials' && canViewMaterials && (
            <Card className="space-y-4">
              <SectionHeader
                title="Study material modules"
                description="Publish or update revision digests visible to students."
                action={
                  canPublishTests ? (
                    <Button size="sm" onClick={openNewMaterial}>
                      <Plus size={14} className="mr-1.5" />
                      Add material
                    </Button>
                  ) : null
                }
              />
              <div className="grid gap-4 md:grid-cols-2">
                {materials.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between rounded-lg border border-border bg-surface p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-primary">{item.subject}</span>
                        <span className="text-xs text-muted">{item.pages} pages</span>
                      </div>
                      <h3 className="mt-1 text-sm font-semibold text-foreground-strong">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-xs text-muted">{item.summary}</p>
                    </div>
                    {canPublishTests && (
                      <div className="mt-3 flex justify-end gap-2 border-t border-border pt-3">
                        <Button variant="outline" size="sm" onClick={() => openEditMaterial(item)}>
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setMaterials(dashboardService.deleteStudyMaterial(item.id))
                            setNotice(`Deleted "${item.title}".`)
                          }}
                        >
                          Remove
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}

          {tab === 'cohorts' && canViewBatches && (
            <Card className="space-y-3">
              <SectionHeader
                title="Assigned batches"
                action={
                  <Link to={ROUTES.BATCHES} className="text-xs font-semibold text-primary hover:underline">
                    Open batches
                  </Link>
                }
              />
              {activeBatches.length === 0 ? (
                <p className="py-4 text-xs text-muted">No active batches loaded.</p>
              ) : (
                <div className="divide-y divide-border">
                  {activeBatches.map((batch) => (
                    <div key={batch.id} className="flex items-center justify-between py-2.5">
                      <span className="text-sm font-medium text-foreground-strong">{batch.name}</span>
                      <StatusPill tone="active">Active</StatusPill>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}
        </>
      )}

      {/* Mains Evaluation Dialog */}
      <Dialog
        open={Boolean(activeSubmission)}
        onClose={() => setActiveSubmission(null)}
        title={
          isNewSubmission
            ? 'Validate new Mains answer sheet'
            : `Evaluate: ${activeSubmission?.studentName ?? ''}`
        }
        className="max-w-xl"
      >
        {activeSubmission && (
          <form onSubmit={handleSaveEvaluation} className="space-y-4">
            {isNewSubmission ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField label="Candidate name *" htmlFor="m-student" error={mainsErrors.studentName}>
                  <Input
                    id="m-student"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    required
                  />
                </FormField>
                <FormField label="Paper title *" htmlFor="m-paper" error={mainsErrors.paperTitle}>
                  <Input
                    id="m-paper"
                    value={paperTitle}
                    onChange={(e) => setPaperTitle(e.target.value)}
                    placeholder="e.g. GS II — Polity Essay"
                    required
                  />
                </FormField>
              </div>
            ) : (
              <div className="rounded-md border border-border bg-surface p-3">
                <p className="text-xs font-medium text-muted">
                  {activeSubmission.paperTitle} · {activeSubmission.batchName}
                </p>
                <p className="mt-1.5 text-sm text-foreground">
                  {activeSubmission.answerSheetExcerpt}
                </p>
              </div>
            )}

            <FormField
              label="Answer sheet reference *"
              htmlFor="mains-answer-sheet"
              error={mainsErrors.answerSheetRef}
            >
              <Input
                id="mains-answer-sheet"
                value={answerSheetRef}
                onChange={(e) => setAnswerSheetRef(e.target.value)}
                placeholder="uploads/sheets/candidate-paper.pdf"
                required
              />
            </FormField>

            <FormField label="Model answer key (optional)" htmlFor="mains-answer-key">
              <Input
                id="mains-answer-key"
                value={answerKeyRef}
                onChange={(e) => setAnswerKeyRef(e.target.value)}
                placeholder="Optional model key link"
              />
            </FormField>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Difficulty *" htmlFor="mains-difficulty" error={mainsErrors.difficulty}>
                <Select
                  id="mains-difficulty"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as MainsDifficulty | '')}
                  required
                >
                  <option value="">Select difficulty</option>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </Select>
              </FormField>

              <FormField
                label={`Marks (0 – ${activeSubmission.maxMarks}) *`}
                htmlFor="mains-marks"
                error={mainsErrors.awardedMarks}
              >
                <Input
                  id="mains-marks"
                  type="number"
                  min={0}
                  max={activeSubmission.maxMarks}
                  value={marksInput}
                  onChange={(e) => setMarksInput(e.target.value)}
                  required
                />
              </FormField>
            </div>

            <FormField label="Evaluator feedback" htmlFor="mains-feedback">
              <textarea
                id="mains-feedback"
                rows={3}
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                className="w-full rounded-md border border-border bg-surface-elevated px-3 py-2 text-sm text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/20"
              />
            </FormField>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setActiveSubmission(null)}>
                Cancel
              </Button>
              <Button type="submit">Save evaluation</Button>
            </div>
          </form>
        )}
      </Dialog>

      {/* Prelims Exam Builder Dialog */}
      <Dialog
        open={examModalOpen}
        onClose={() => setExamModalOpen(false)}
        title={editingExamId ? 'Edit Prelims exam' : 'Create Prelims exam'}
        className="max-w-2xl"
      >
        <form onSubmit={handleSaveExam} className="space-y-4">
          {examErrors.questions && <Alert variant="error">{examErrors.questions}</Alert>}
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Exam title *" htmlFor="ex-title" error={examErrors.title}>
              <Input id="ex-title" value={examTitle} onChange={(e) => setExamTitle(e.target.value)} required />
            </FormField>
            <FormField label="Subject *" htmlFor="ex-subject" error={examErrors.subject}>
              <Input id="ex-subject" value={examSubject} onChange={(e) => setExamSubject(e.target.value)} required />
            </FormField>
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            <FormField label="Minutes *" htmlFor="ex-dur" error={examErrors.durationMinutes}>
              <Input id="ex-dur" type="number" min={1} value={examDuration} onChange={(e) => setExamDuration(e.target.value)} required />
            </FormField>
            <FormField label="+ Marks *" htmlFor="ex-marks" error={examErrors.marksPerQuestion}>
              <Input id="ex-marks" type="number" step="0.5" min={0.5} value={examMarks} onChange={(e) => setExamMarks(e.target.value)} required />
            </FormField>
            <FormField label="− Penalty" htmlFor="ex-neg" error={examErrors.negativeMark}>
              <Input id="ex-neg" type="number" step="0.01" min={0} value={examNegMark} onChange={(e) => setExamNegMark(e.target.value)} required />
            </FormField>
            <FormField label="Status" htmlFor="ex-status">
              <Select
                id="ex-status"
                value={examStatus}
                onChange={(e) => setExamStatus(e.target.value as 'available' | 'upcoming')}
              >
                <option value="available">Published</option>
                <option value="upcoming">Scheduled</option>
              </Select>
            </FormField>
          </div>

          <div className="space-y-3 border-t border-border pt-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-foreground-strong">
                Questions ({examQuestions.length})
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setExamQuestions((prev) => [...prev, emptyQuestion(examSubject)])}
              >
                <Plus size={13} className="mr-1" />
                Add question
              </Button>
            </div>

            {examQuestions.map((q, qIdx) => (
              <div key={q.id} className="space-y-2.5 rounded-md border border-border bg-surface p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground-strong">
                    Question {qIdx + 1}
                  </span>
                  {examQuestions.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setExamQuestions((prev) => prev.filter((item) => item.id !== q.id))
                      }
                      className="text-xs text-danger hover:underline"
                    >
                      Remove
                    </button>
                  )}
                </div>
                <Input
                  placeholder="Enter question statement..."
                  value={q.prompt}
                  onChange={(e) =>
                    setExamQuestions((prev) =>
                      prev.map((item) => (item.id === q.id ? { ...item, prompt: e.target.value } : item)),
                    )
                  }
                />
                <div className="grid gap-2 sm:grid-cols-2">
                  {q.options.map((opt, oIdx) => (
                    <div key={oIdx} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name={`correct-${q.id}`}
                        checked={q.correctIndex === oIdx}
                        onChange={() =>
                          setExamQuestions((prev) =>
                            prev.map((item) =>
                              item.id === q.id ? { ...item, correctIndex: oIdx } : item,
                            ),
                          )
                        }
                        aria-label={`Mark option ${String.fromCharCode(65 + oIdx)} correct`}
                      />
                      <Input
                        placeholder={`Option ${String.fromCharCode(65 + oIdx)}`}
                        value={opt}
                        className="h-8 text-xs"
                        onChange={(e) =>
                          setExamQuestions((prev) =>
                            prev.map((item) =>
                              item.id === q.id
                                ? {
                                    ...item,
                                    options: item.options.map((v, i) =>
                                      i === oIdx ? e.target.value : v,
                                    ),
                                  }
                                : item,
                            ),
                          )
                        }
                      />
                    </div>
                  ))}
                </div>
                <Input
                  placeholder="Model explanation (shown after submission)"
                  value={q.explanation}
                  className="h-8 text-xs"
                  onChange={(e) =>
                    setExamQuestions((prev) =>
                      prev.map((item) =>
                        item.id === q.id ? { ...item, explanation: e.target.value } : item,
                      ),
                    )
                  }
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setExamModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save exam</Button>
          </div>
        </form>
      </Dialog>

      {/* Study Material Editor Dialog */}
      <Dialog
        open={matModalOpen}
        onClose={() => setMatModalOpen(false)}
        title={editingMatId ? 'Edit study material' : 'Add study material'}
        className="max-w-xl"
      >
        <form onSubmit={handleSaveMaterial} className="space-y-4">
          <FormField label="Title *" htmlFor="mat-title" error={matErrors.title}>
            <Input id="mat-title" value={matTitle} onChange={(e) => setMatTitle(e.target.value)} required />
          </FormField>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Subject *" htmlFor="mat-sub" error={matErrors.subject}>
              <Input id="mat-sub" value={matSubject} onChange={(e) => setMatSubject(e.target.value)} required />
            </FormField>
            <FormField label="Pages *" htmlFor="mat-pages" error={matErrors.pages}>
              <Input id="mat-pages" type="number" min={1} value={matPages} onChange={(e) => setMatPages(e.target.value)} required />
            </FormField>
          </div>
          <FormField label="Summary *" htmlFor="mat-summary" error={matErrors.summary}>
            <Input id="mat-summary" value={matSummary} onChange={(e) => setMatSummary(e.target.value)} required />
          </FormField>
          <FormField
            label="Syllabus points (one per line) *"
            htmlFor="mat-sections"
            error={matErrors.sections}
          >
            <textarea
              id="mat-sections"
              rows={4}
              value={matSectionsText}
              onChange={(e) => setMatSectionsText(e.target.value)}
              placeholder="Enter one revision point per line..."
              className="w-full rounded-md border border-border bg-surface-elevated px-3 py-2 text-sm text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/20"
              required
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setMatModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save material</Button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}