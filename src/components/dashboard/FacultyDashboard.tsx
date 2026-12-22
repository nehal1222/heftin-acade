import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Download, Eye, FileText, Plus, Search, Trash2, Upload } from 'lucide-react'
import { APP_ENV } from '@/lib/env'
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
import {
  SectionHeader,
  StatusPill,
  WorkspaceHeader,
  WorkspaceTabs,
} from '@/components/dashboard/DashboardPrimitives'
import { QuestionBankPicker } from '@/components/exams/QuestionBankPicker'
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
import { getCeilingTier, RIGHTS } from '@/lib/rights'
import { type BankQuestion } from '@/services/academy-workspace.service'
import { dashboardService } from '@/services/dashboard.service'
import { formatFileSize, isPdfFile, materialService } from '@/services/material.service'
import { meService, type MyClass } from '@/services/me.service'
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
    const canEditMaterials = hasRight(RIGHTS.MATERIAL_EDIT) || canPublishTests
const canViewMaterials = hasRight(RIGHTS.MATERIAL_VIEW) || canPublishTests
  const canViewBatches = hasRight(RIGHTS.BATCHES_VIEW)

  const tenantOrgId = user?.organization?.id ?? 'heftin-academy-test-org'
  const tenantOrgName =
    user?.organization?.display_name || user?.organization?.name || 'Heftin Academy Test Organization'
  const examOrgFilter = user?.access?.heftin_admin ? undefined : tenantOrgId

  const [tab, setTab] = useState<FacultyTab>('mains')
  const [data, setData] = useState<FacultyOverviewData | null>(null)
  const [myClasses, setMyClasses] = useState<MyClass[]>([])
  const [prelimsExams, setPrelimsExams] = useState<PrelimsExam[]>(() =>
    dashboardService.getPrelimsExams(examOrgFilter),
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
  const [examPreset, setExamPreset] = useState('')
  const [examTitle, setExamTitle] = useState('')
  const [examSubject, setExamSubject] = useState('')
  const [examCustomSubjectMode, setExamCustomSubjectMode] = useState(false)
  const [examDuration, setExamDuration] = useState('15')
  const [examCustomDurationMode, setExamCustomDurationMode] = useState(false)
  const [examMarks, setExamMarks] = useState('2')
  const [examCustomMarksMode, setExamCustomMarksMode] = useState(false)
  const [examNegMark, setExamNegMark] = useState('0.66')
  const [examCustomNegMode, setExamCustomNegMode] = useState(false)
  const [examStartAt, setExamStartAt] = useState('')
  const [examStatus, setExamStatus] = useState<'available' | 'upcoming'>('available')
  const [examQuestions, setExamQuestions] = useState<PrelimsQuestion[]>([])
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [examErrors, setExamErrors] = useState<Record<string, string>>({})

  // Study Material modal
  const pdfInputRef = useRef<HTMLInputElement | null>(null)
  const [matModalOpen, setMatModalOpen] = useState(false)
  const [editingMatId, setEditingMatId] = useState<string | null>(null)
  const [matTitle, setMatTitle] = useState('')
  const [matSubject, setMatSubject] = useState('')
  const [matPages, setMatPages] = useState('15')
  const [matSummary, setMatSummary] = useState('')
  const [matSectionsText, setMatSectionsText] = useState('')
  const [matFile, setMatFile] = useState<File | null>(null)
  const [matExistingPdfName, setMatExistingPdfName] = useState('')
  const [matExistingPdfSize, setMatExistingPdfSize] = useState<number | undefined>(undefined)
  const [matDragging, setMatDragging] = useState(false)
  const [matUploadProgress, setMatUploadProgress] = useState(0)
  const [matSaving, setMatSaving] = useState(false)
  const [matErrors, setMatErrors] = useState<Record<string, string>>({})
  const [previewMaterial, setPreviewMaterial] = useState<StudyMaterialItem | null>(null)

  const load = useCallback(async () => {
    setState('loading')
    setError(null)
    try {
      const [overview, loadedMaterials, classList] = await Promise.all([
        dashboardService.loadFacultyOverview(rights),
        materialService.listMaterials().catch(() => dashboardService.getStudyMaterials()),
        meService
          .getMyClasses({
            userId: user?.id,
            email: user?.email,
            orgId: tenantOrgId,
            orgName: tenantOrgName,
          })
          .catch(() => ({ total: 0, items: [] as MyClass[] })),
      ])
      setData(overview)
      setMyClasses(classList.items)
      setPrelimsExams(dashboardService.getPrelimsExams(examOrgFilter))
      setMaterials(loadedMaterials)
      setState('ready')
    } catch (err) {
      const apiState = getApiState(err)
      setState(apiState)
      if (apiState !== 'forbidden') {
        setError(getErrorMessage(err, 'Failed to load faculty workspace.'))
      }
    }
  }, [rights, examOrgFilter])

  useEffect(() => {
    if (ceilingTier === 'empty') {
      setState('ready')
      return
    }
    void load()
  }, [ceilingTier, load])

  useEffect(() => {
    const hasPendingStart = prelimsExams.some(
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
  }, [prelimsExams, nowMs])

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

  const examSubjectOptions = useMemo(
    () =>
      Array.from(
        new Set(
          [
            ...EXAM_SUBJECT_OPTIONS,
            ...prelimsExams.map((e) => e.subject),
            ...subjects.map((s) => (typeof s === 'string' ? s : s.display_name || s.code)),
          ]
            .map((s) => s.trim())
            .filter(Boolean),
        ),
      ),
    [prelimsExams, subjects],
  )

  function applyExamPreset(presetId: string) {
    setExamPreset(presetId)
    const preset = PRELIMS_EXAM_PRESETS.find((item) => item.id === presetId)
    if (!preset) return
    setExamTitle(preset.title)
    setExamSubject(preset.subject)
    setExamCustomSubjectMode(!examSubjectOptions.includes(preset.subject))
    setExamDuration(preset.duration)
    setExamCustomDurationMode(!EXAM_DURATION_OPTIONS.includes(Number(preset.duration)))
    setExamMarks(preset.marks)
    setExamCustomMarksMode(!EXAM_MARKS_OPTIONS.includes(Number(preset.marks)))
    setExamNegMark(preset.negative)
    setExamCustomNegMode(!EXAM_PENALTY_OPTIONS.includes(Number(preset.negative)))
    setExamErrors({})
  }

  function openNewExam() {
    setEditingExamId(null)
    setExamPreset('')
    setExamTitle('')
    setExamSubject('General Studies I')
    setExamCustomSubjectMode(false)
    setExamDuration('15')
    setExamCustomDurationMode(false)
    setExamMarks('2')
    setExamCustomMarksMode(false)
    setExamNegMark('0.66')
    setExamCustomNegMode(false)
    setExamStartAt('')
    setExamStatus('available')
    setExamQuestions([emptyQuestion('General Studies I')])
    setExamErrors({})
    setExamModalOpen(true)
  }

  function openEditExam(exam: PrelimsExam) {
    const localStart = toDateTimeLocalValue(exam.startAt)
    setEditingExamId(exam.id)
    setExamPreset('')
    setExamTitle(exam.title)
    setExamSubject(exam.subject)
    setExamCustomSubjectMode(!examSubjectOptions.includes(exam.subject))
    setExamDuration(String(exam.durationMinutes))
    setExamCustomDurationMode(!EXAM_DURATION_OPTIONS.includes(exam.durationMinutes))
    setExamMarks(String(exam.marksPerQuestion))
    setExamCustomMarksMode(!EXAM_MARKS_OPTIONS.includes(exam.marksPerQuestion))
    setExamNegMark(String(exam.negativeMark))
    setExamCustomNegMode(!EXAM_PENALTY_OPTIONS.includes(exam.negativeMark))
    setExamStartAt(localStart)
    setExamStatus(
      isFutureDateTime(localStart)
        ? 'upcoming'
        : exam.status === 'upcoming'
          ? 'upcoming'
          : 'available',
    )
    setExamQuestions(exam.questions.length > 0 ? exam.questions : [emptyQuestion(exam.subject)])
    setExamErrors({})
    setExamModalOpen(true)
  }

  function handleExamStartAtChange(value: string) {
    setExamStartAt(value)
    if (isFutureDateTime(value)) {
      setExamStatus('upcoming')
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
    setExamQuestions((prev) => {
      const hasOnlyBlank =
        prev.length === 1 &&
        !prev[0].prompt.trim() &&
        prev[0].options.every((opt) => !opt.trim())
      return hasOnlyBlank ? imported : [...prev, ...imported]
    })
  }

  function handleSaveExam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const futureStart = isFutureDateTime(examStartAt)
    const resolvedStatus: 'available' | 'upcoming' = futureStart ? 'upcoming' : examStatus
    const startIso = examStartAt ? new Date(examStartAt).toISOString() : undefined
    const input = {
      title: examTitle,
      subject: examSubject,
      durationMinutes: Number(examDuration),
      marksPerQuestion: Number(examMarks),
      negativeMark: Number(examNegMark),
      startAt: examStartAt || undefined,
      scheduledFor:
        futureStart && startIso
          ? `Starts ${formatExamStartDateTime(startIso)}`
          : resolvedStatus === 'available'
            ? 'Open now'
            : 'Scheduled',
      status: resolvedStatus,
      questions: examQuestions,
    }
    const validationErrors = validatePrelimsExamInput(input)
    if (Object.keys(validationErrors).length > 0) {
      setExamErrors(validationErrors)
      return
    }

    const saved: PrelimsExam = {
      id: editingExamId ?? `prelims-${Date.now()}`,
      orgId: tenantOrgId,
      orgName: tenantOrgName,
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
        subject: q.subject.trim() || input.subject.trim(),
        options: q.options.map((o) => o.trim()),
        explanation: q.explanation.trim(),
      })),
    }

    setPrelimsExams(dashboardService.savePrelimsExam(saved, examOrgFilter))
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
    setMatFile(null)
    setMatExistingPdfName('')
    setMatExistingPdfSize(undefined)
    setMatUploadProgress(0)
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
    setMatFile(null)
    setMatExistingPdfName(item.pdfFileName ?? `${item.title}.pdf`)
    setMatExistingPdfSize(item.pdfSizeBytes)
    setMatUploadProgress(0)
    setMatErrors({})
    setMatModalOpen(true)
  }

  function selectMaterialPdf(file: File | null) {
    if (!file) return
    if (!isPdfFile(file)) {
      setMatErrors((prev) => ({ ...prev, pdf: 'Only PDF (.pdf) files are accepted.' }))
      return
    }
    if (file.size > APP_ENV.maxUploadMb * 1024 * 1024) {
      setMatErrors((prev) => ({ ...prev, pdf: `PDF must be ${APP_ENV.maxUploadMb} MB or smaller.` }))
      return
    }
    setMatErrors((prev) => {
      const { pdf: _removed, ...rest } = prev
      return rest
    })
    setMatFile(file)
    if (!matTitle.trim()) {
      const cleanedName = file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim()
      if (cleanedName) setMatTitle(cleanedName)
    }
  }

  function handleMaterialFileInput(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null
    selectMaterialPdf(file)
    event.target.value = ''
  }

  function handleMaterialDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setMatDragging(false)
    const file = event.dataTransfer.files?.[0] ?? null
    selectMaterialPdf(file)
  }

  async function handleSaveMaterial(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const sections = matSectionsText.split('\n').map((l) => l.trim()).filter(Boolean)
    const validationErrors = validateStudyMaterialInput({
      title: matTitle,
      subject: matSubject,
      pages: Number(matPages),
      summary: matSummary,
      sections,
      hasPdfFile: Boolean(matFile),
      pdfFileName: matExistingPdfName || undefined,
    })
    if (Object.keys(validationErrors).length > 0) {
      setMatErrors(validationErrors)
      return
    }
    const existing = editingMatId ? materials.find((m) => m.id === editingMatId) ?? null : null
    setMatSaving(true)
    setMatUploadProgress(0)
    try {
      const { item, items } = await materialService.saveMaterial({
        id: editingMatId,
        title: matTitle,
        subject: matSubject,
        pages: Number(matPages),
        summary: matSummary,
        sections,
        file: matFile,
        existing,
        onUploadProgress: (pct) => setMatUploadProgress(pct),
      })
      setMaterials(items)
      setMatModalOpen(false)
      setNotice(`Study material PDF "${item.title}" saved and synced to learners.`)
    } catch (err) {
      setMatErrors({ submit: getErrorMessage(err, 'Failed to upload study material PDF.') })
    } finally {
      setMatSaving(false)
    }
  }

  async function handleDeleteMaterial(item: StudyMaterialItem) {
    try {
      const next = await materialService.deleteMaterial(item.id)
      setMaterials(next)
      if (previewMaterial?.id === item.id) setPreviewMaterial(null)
      setNotice(`Deleted "${item.title}".`)
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete study material.'))
    }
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
          { label: 'Active cohorts', value: canViewBatches ? activeBatches.length : '\u2014' },
        ]}
        actions={
          <>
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
                              {item.difficulty || '\u2014'}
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
                  {prelimsExams.map((exam) => {
                    const effectiveStatus = resolvePrelimsEffectiveStatus(exam, nowMs)
                    const countdown = formatCountdown(exam.startAt, nowMs)
                    const lockedByTimer = effectiveStatus === 'upcoming' && !countdown.hasStarted

                    return (
                      <TableRow key={exam.id}>
                        <TableCell>
                          <p className="font-medium text-foreground-strong">{exam.title}</p>
                          <p className="text-xs text-muted">{exam.subject}</p>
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
                          <StatusPill tone={effectiveStatus === 'upcoming' ? 'neutral' : 'active'}>
                            {effectiveStatus === 'upcoming' ? 'Scheduled' : 'Published'}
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
                                setPrelimsExams(dashboardService.deletePrelimsExam(exam.id, examOrgFilter))
                                setNotice(`Removed exam "${exam.title}".`)
                              }}
                            >
                              <Trash2 size={14} className="text-danger" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </Card>
          )}

          {tab === 'materials' && canViewMaterials && (
            <Card className="space-y-4">
              <SectionHeader
                title="Study material PDFs"
                description="Upload and manage PDF notes and revision booklets for learners."
                action={
                  canEditMaterials ? (
                    <Button size="sm" onClick={openNewMaterial}>
                      <Upload size={14} className="mr-1.5" />
                      Upload PDF material
                    </Button>
                  ) : null
                }
              />
              {materials.length === 0 ? (
                <AsyncState
                  state="empty"
                  title="No PDF study materials yet"
                  description="Upload a PDF booklet or revision notes to share with learners."
                  action={
                    canEditMaterials ? (
                      <Button size="sm" onClick={openNewMaterial}>
                        <Upload size={14} className="mr-1.5" />
                        Upload PDF material
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {materials.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col justify-between rounded-lg border border-border bg-surface p-4"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-primary">{item.subject}</span>
                          <span className="inline-flex items-center gap-1 rounded bg-rose-500/10 px-1.5 py-0.5 text-[11px] font-semibold text-rose-700">
                            <FileText size={11} aria-hidden="true" />
                            PDF {'\u00b7'} {item.pages} pages
                          </span>
                        </div>
                        <h3 className="mt-1.5 text-sm font-semibold text-foreground-strong">
                          {item.title}
                        </h3>
                        <p className="mt-1 text-xs text-muted">{item.summary}</p>
                        {item.pdfFileName && (
                          <p className="mt-2 truncate font-mono text-[11px] text-muted">
                            {item.pdfFileName}
                            {item.pdfSizeBytes ? ` (${formatFileSize(item.pdfSizeBytes)})` : ''}
                          </p>
                        )}
                      </div>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button variant="outline" size="sm" onClick={() => setPreviewMaterial(item)}>
                            <Eye size={13} className="mr-1" />
                            Preview PDF
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => materialService.downloadMaterialPdf(item)}>
                            <Download size={13} className="mr-1" />
                            Download
                          </Button>
                        </div>
                        {canEditMaterials && (
                          <div className="flex items-center gap-1.5">
                            <Button variant="outline" size="sm" onClick={() => openEditMaterial(item)}>
                              Edit
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => void handleDeleteMaterial(item)}>
                              Remove
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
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
              {myClasses.length > 0 ? (
                <div className="divide-y divide-border">
                  {myClasses.map((cls) => (
                    <div key={cls.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <div>
                        <p className="text-sm font-medium text-foreground-strong">{cls.name}</p>
                        <p className="text-xs text-muted">
                          {cls.department || 'General'}
                          {cls.student_count !== null ? ` · ${cls.student_count} learners` : ''}
                          {cls.attendance_percent_30d !== null
                            ? ` · 30d avg attendance ${cls.attendance_percent_30d}%`
                            : ''}
                        </p>
                      </div>
                      <StatusPill tone="active">Active</StatusPill>
                    </div>
                  ))}
                </div>
              ) : activeBatches.length === 0 ? (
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
                    placeholder="e.g. GS II \u2014 Polity Essay"
                    required
                  />
                </FormField>
              </div>
            ) : (
              <div className="rounded-md border border-border bg-surface p-3">
                <p className="text-xs font-medium text-muted">
                  {activeSubmission.paperTitle} {'\u00b7'} {activeSubmission.batchName}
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
                label={`Marks (0 \u2013 ${activeSubmission.maxMarks}) *`}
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

          {!editingExamId && (
            <FormField label="Exam template preset" htmlFor="ex-preset">
              <Select
                id="ex-preset"
                value={examPreset}
                onChange={(e) => applyExamPreset(e.target.value)}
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

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField
              label="Exam title *"
              htmlFor="ex-title"
              error={examErrors.title}
              hint={EXAM_NAME_FORMAT_HINT}
            >
              <Input
                id="ex-title"
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                placeholder="e.g. UPSC GS Paper I \u2014 Mock Test"
                required
              />
            </FormField>
            <FormField
              label="Subject *"
              htmlFor={examCustomSubjectMode ? 'ex-subject' : 'ex-subject-select'}
              error={examErrors.subject}
              hint={examCustomSubjectMode ? EXAM_NAME_FORMAT_HINT : undefined}
            >
              <div className="space-y-2">
                <Select
                  id="ex-subject-select"
                  value={examCustomSubjectMode ? '__custom__' : examSubject}
                  onChange={(e) => {
                    if (e.target.value === '__custom__') {
                      setExamCustomSubjectMode(true)
                      setExamSubject('')
                    } else {
                      setExamCustomSubjectMode(false)
                      setExamSubject(e.target.value)
                    }
                  }}
                >
                  {examSubjectOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                  <option value="__custom__">Custom subject...</option>
                </Select>
                {examCustomSubjectMode && (
                  <Input
                    id="ex-subject"
                    value={examSubject}
                    onChange={(e) => setExamSubject(e.target.value)}
                    placeholder="Enter custom subject..."
                    required
                  />
                )}
              </div>
            </FormField>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <FormField label="Minutes *" htmlFor="ex-dur-select" error={examErrors.durationMinutes}>
              <div className="space-y-2">
                <Select
                  id="ex-dur-select"
                  value={examCustomDurationMode ? '__custom__' : String(Number(examDuration))}
                  onChange={(e) => {
                    if (e.target.value === '__custom__') {
                      setExamCustomDurationMode(true)
                    } else {
                      setExamCustomDurationMode(false)
                      setExamDuration(e.target.value)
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
                {examCustomDurationMode && (
                  <Input
                    id="ex-dur"
                    type="number"
                    min={1}
                    value={examDuration}
                    onChange={(e) => setExamDuration(e.target.value)}
                    required
                  />
                )}
              </div>
            </FormField>
            <FormField label="+ Marks *" htmlFor="ex-marks-select" error={examErrors.marksPerQuestion}>
              <div className="space-y-2">
                <Select
                  id="ex-marks-select"
                  value={examCustomMarksMode ? '__custom__' : String(Number(examMarks))}
                  onChange={(e) => {
                    if (e.target.value === '__custom__') {
                      setExamCustomMarksMode(true)
                    } else {
                      setExamCustomMarksMode(false)
                      setExamMarks(e.target.value)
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
                {examCustomMarksMode && (
                  <Input
                    id="ex-marks"
                    type="number"
                    step="0.25"
                    min={0.5}
                    value={examMarks}
                    onChange={(e) => setExamMarks(e.target.value)}
                    required
                  />
                )}
              </div>
            </FormField>
            <FormField label="Penalty (- marks)" htmlFor="ex-neg-select" error={examErrors.negativeMark}>
              <div className="space-y-2">
                <Select
                  id="ex-neg-select"
                  value={examCustomNegMode ? '__custom__' : String(Number(examNegMark))}
                  onChange={(e) => {
                    if (e.target.value === '__custom__') {
                      setExamCustomNegMode(true)
                    } else {
                      setExamCustomNegMode(false)
                      setExamNegMark(e.target.value)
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
                {examCustomNegMode && (
                  <Input
                    id="ex-neg"
                    type="number"
                    step="0.01"
                    min={0}
                    value={examNegMark}
                    onChange={(e) => setExamNegMark(e.target.value)}
                    required
                  />
                )}
              </div>
            </FormField>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <FormField
                label="Exam start timer (optional)"
                htmlFor="ex-start"
                error={examErrors.startAt}
                hint={
                  examStartAt && isFutureDateTime(examStartAt)
                    ? 'Future start timer set. Status automatically switches to Scheduled until start time.'
                    : 'Optional start date & time. Future start times automatically set status to Scheduled.'
                }
              >
                <div className="flex items-center gap-2">
                  <Input
                    id="ex-start"
                    type="datetime-local"
                    value={examStartAt}
                    onChange={(e) => handleExamStartAtChange(e.target.value)}
                  />
                  {examStartAt && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setExamStartAt('')
                        if (examStatus === 'upcoming') setExamStatus('available')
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
              htmlFor="ex-status"
              hint={
                isFutureDateTime(examStartAt)
                  ? 'Locked to Scheduled by active start timer.'
                  : undefined
              }
            >
              <Select
                id="ex-status"
                value={isFutureDateTime(examStartAt) ? 'upcoming' : examStatus}
                disabled={isFutureDateTime(examStartAt)}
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
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setExamQuestions((prev) => [...prev, emptyQuestion(examSubject)])}
              >
                <Plus size={13} className="mr-1" />
                Add question
              </Button>
            </div>

            <QuestionBankPicker
              questionType="prelims_mcq"
              orgId={tenantOrgId}
              isSuperAdmin={Boolean(user?.access?.heftin_admin)}
              existingPrompts={examQuestions.map((q) => q.prompt)}
              onAddQuestions={handleAddBankQuestions}
            />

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

      {/* Study Material PDF Upload / Editor Dialog */}
      <Dialog
        open={matModalOpen}
        onClose={() => !matSaving && setMatModalOpen(false)}
        title={editingMatId ? 'Edit PDF study material' : 'Upload PDF study material'}
        className="max-w-xl"
      >
        <form onSubmit={(e) => void handleSaveMaterial(e)} className="space-y-4">
          {matErrors.submit && <Alert variant="error">{matErrors.submit}</Alert>}
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground">PDF document *</label>
            <input ref={pdfInputRef} type="file" accept=".pdf,application/pdf" onChange={handleMaterialFileInput} className="hidden" />
            <div
              onDragOver={(e) => { e.preventDefault(); setMatDragging(true) }}
              onDragLeave={() => setMatDragging(false)}
              onDrop={handleMaterialDrop}
              onClick={() => !matSaving && pdfInputRef.current?.click()}
              className={`cursor-pointer rounded-lg border border-dashed p-4 text-center transition-colors ${matDragging ? 'border-primary bg-primary-soft/30' : 'border-border bg-surface hover:border-primary/60'}`}
            >
              <Upload size={20} className="mx-auto text-primary" aria-hidden="true" />
              <p className="mt-1.5 text-xs font-medium text-foreground-strong">Drop a PDF here or click to browse</p>
              <p className="mt-0.5 text-[11px] text-muted">PDF format only (.pdf) {'\u00b7'} Max {APP_ENV.maxUploadMb} MB</p>
            </div>
            {(matFile || matExistingPdfName) && (
              <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-card px-3 py-2 text-xs">
                <div className="flex min-w-0 items-center gap-2">
                  <FileText size={14} className="shrink-0 text-rose-600" aria-hidden="true" />
                  <span className="truncate font-medium text-foreground-strong">{matFile ? matFile.name : matExistingPdfName}</span>
                  <span className="shrink-0 text-muted">({formatFileSize(matFile ? matFile.size : matExistingPdfSize)})</span>
                </div>
                {matFile && (
                  <button type="button" disabled={matSaving} onClick={() => setMatFile(null)} className="shrink-0 text-xs text-danger hover:underline">Clear</button>
                )}
              </div>
            )}
            {matErrors.pdf && <p className="text-xs text-danger">{matErrors.pdf}</p>}
            {matSaving && matUploadProgress > 0 && (
              <div className="space-y-1">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
                  <div className="h-full bg-primary transition-all" style={{ width: `${matUploadProgress}%` }} />
                </div>
                <p className="text-right text-[11px] text-muted">Uploading {matUploadProgress}%</p>
              </div>
            )}
          </div>
          <FormField label="Title *" htmlFor="mat-title" error={matErrors.title}>
            <Input id="mat-title" value={matTitle} onChange={(e) => setMatTitle(e.target.value)} disabled={matSaving} required />
          </FormField>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Subject *" htmlFor="mat-sub" error={matErrors.subject}>
              <Input id="mat-sub" value={matSubject} onChange={(e) => setMatSubject(e.target.value)} disabled={matSaving} required />
            </FormField>
            <FormField label="Pages *" htmlFor="mat-pages" error={matErrors.pages}>
              <Input id="mat-pages" type="number" min={1} value={matPages} onChange={(e) => setMatPages(e.target.value)} disabled={matSaving} required />
            </FormField>
          </div>
          <FormField label="Summary *" htmlFor="mat-summary" error={matErrors.summary}>
            <Input id="mat-summary" value={matSummary} onChange={(e) => setMatSummary(e.target.value)} disabled={matSaving} required />
          </FormField>
          <FormField label="Key topics / chapter outline (optional, one per line)" htmlFor="mat-sections" error={matErrors.sections}>
            <textarea
              id="mat-sections"
              rows={3}
              value={matSectionsText}
              onChange={(e) => setMatSectionsText(e.target.value)}
              placeholder="Optional topic index shown alongside the PDF viewer..."
              disabled={matSaving}
              className="w-full rounded-md border border-border bg-surface-elevated px-3 py-2 text-sm text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/20"
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setMatModalOpen(false)} disabled={matSaving}>Cancel</Button>
            <Button type="submit" loading={matSaving}>{editingMatId ? 'Update PDF material' : 'Upload PDF material'}</Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(previewMaterial)}
        onClose={() => setPreviewMaterial(null)}
        title={previewMaterial?.title ?? 'PDF Study Material'}
        className="max-w-4xl"
      >
        {previewMaterial && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-primary">{previewMaterial.subject}</span>
                <span className="text-muted">
                  {'\u00b7'} {previewMaterial.pages} pages
                  {previewMaterial.pdfFileName ? ` \u00b7 ${previewMaterial.pdfFileName}` : ''}
                </span>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => materialService.downloadMaterialPdf(previewMaterial)}>
                <Download size={13} className="mr-1.5" />
                Download PDF
              </Button>
            </div>
            <div className="overflow-hidden rounded-lg border border-border bg-surface">
              <iframe title={previewMaterial.title} src={materialService.resolvePdfUrl(previewMaterial)} className="h-[62vh] w-full bg-white" />
            </div>
            <div className="flex justify-end">
              <Button variant="outline" onClick={() => setPreviewMaterial(null)}>Close</Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  )
}
