import { useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from 'react'
import {
  CheckCircle2,
  Clock,
  Eye,
  FileImage,
  FileText,
  FileUp,
  Plus,
  Search,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react'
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
import { StatusPill } from '@/components/dashboard/DashboardPrimitives'
import { QuestionBankPicker } from '@/components/exams/QuestionBankPicker'
import { useAuth } from '@/contexts/useAuth'
import { APP_ENV } from '@/lib/env'
import {
  EXAM_DURATION_OPTIONS,
  EXAM_SUBJECT_OPTIONS,
  MAINS_PAPER_CODE_OPTIONS,
} from '@/lib/exam-presets'
import {
  EXAM_NAME_FORMAT_HINT,
  PAPER_CODE_FORMAT_HINT,
  formatCountdown,
  formatExamStartDateTime,
  isFutureDateTime,
  normalizePaperCode,
  resolveMainsEffectiveStatus,
  toDateTimeLocalValue,
} from '@/lib/exam-timer'
import {
  ALLOWED_ANSWER_SHEET_EXTENSIONS,
  calculateMainsTotalMarks,
  evaluateMainsRubric,
  formatFileSize,
  MAX_ANSWER_SHEET_FILES,
  validateAnswerSheetFile,
  validateMainsExamInput,
} from '@/lib/mains-exam-utils'
import { academyWorkspaceService, type BankQuestion } from '@/services/academy-workspace.service'
import { mainsExamService } from '@/services/mains-exam.service'
import type {
  MainsExam,
  MainsExamStatus,
  MainsQuestion,
  MainsSubmission,
} from '@/types/mains-exam'

const TEXTAREA_CLASS =
  'w-full resize-y rounded-md border border-border bg-surface-elevated px-3 py-2 text-sm text-foreground outline-none transition-colors focus:border-ring focus:ring-2 focus:ring-ring/20'

function createBlankMainsQuestion(subject: string): MainsQuestion {
  return {
    id: `mq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    subject: subject || 'General Studies',
    prompt: '',
    maxMarks: 15,
    wordLimit: 250,
    modelPoints: '',
  }
}

type MainsExamWorkspaceProps = {
  canManage: boolean
  createTrigger?: number
  selectedOrgId?: string
  orgOptions?: Array<{ id: string; name: string }>
}

export function MainsExamWorkspace({
  canManage,
  createTrigger = 0,
  selectedOrgId,
  orgOptions = [],
}: MainsExamWorkspaceProps) {
  const { user, access } = useAuth()
  const isSuperAdmin = access.heftin_admin
  const tenantOrgId = user?.organization?.id ?? 'heftin-academy-test-org'
  const tenantOrgName =
    user?.organization?.display_name || user?.organization?.name || 'Heftin Academy Test Organization'
  const effectiveOrgFilter = isSuperAdmin ? (selectedOrgId ?? 'all') : tenantOrgId

  const [exams, setExams] = useState<MainsExam[]>([])
  const [submissions, setSubmissions] = useState<MainsSubmission[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | MainsExamStatus>('all')
  const [notice, setNotice] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Staff Authoring Modal State
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingExamId, setEditingExamId] = useState<string | null>(null)
  const [examOrgId, setExamOrgId] = useState(tenantOrgId)
  const [title, setTitle] = useState('')
  const [paperCode, setPaperCode] = useState('GS-II')
  const [customPaperCodeMode, setCustomPaperCodeMode] = useState(false)
  const [subject, setSubject] = useState('Governance & Polity')
  const [customSubjectMode, setCustomSubjectMode] = useState(false)
  const [durationMinutes, setDurationMinutes] = useState('90')
  const [customDurationMode, setCustomDurationMode] = useState(false)
  const [startAt, setStartAt] = useState('')
  const [dueDate, setDueDate] = useState('2026-12-31')
  const [status, setStatus] = useState<MainsExamStatus>('published')
  const [instructions, setInstructions] = useState(
    'Write on A4/UPSC-margin sheets, number each question clearly, and upload a single PDF or clear page photos.',
  )
  const [questions, setQuestions] = useState<MainsQuestion[]>([])
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})
  const [savingExam, setSavingExam] = useState(false)

  // Student Attempt & Answer-Sheet Upload Modal State
  const [activeStudentExam, setActiveStudentExam] = useState<MainsExam | null>(null)
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [candidateNotes, setCandidateNotes] = useState('')
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [uploadProgress, setUploadProgress] = useState<number>(0)
  const [submittingSheet, setSubmittingSheet] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  // Staff Evaluation Modal State
  const [evalExam, setEvalExam] = useState<MainsExam | null>(null)
  const [selectedSubId, setSelectedSubId] = useState<string | null>(null)
  const [rubricScores, setRubricScores] = useState<Record<string, string>>({})
  const [evaluatorFeedback, setEvaluatorFeedback] = useState('')
  const [evalError, setEvalError] = useState<string | null>(null)
  const [savingEval, setSavingEval] = useState(false)

  const descriptiveBank = useMemo(
    () =>
      academyWorkspaceService
        .listQuestions(isSuperAdmin ? examOrgId : tenantOrgId)
        .filter((q) => q.type === 'mains_descriptive'),
    [isSuperAdmin, examOrgId, tenantOrgId],
  )

  const subjectOptions = useMemo(
    () =>
      Array.from(
        new Set(
          [
            ...EXAM_SUBJECT_OPTIONS,
            ...exams.map((e) => e.subject),
            ...descriptiveBank.map((q) => q.subject),
          ]
            .map((s) => s.trim())
            .filter(Boolean),
        ),
      ),
    [exams, descriptiveBank],
  )

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      try {
        const [loadedExams, loadedSubs] = await Promise.all([
          mainsExamService.listExams(effectiveOrgFilter),
          mainsExamService.listSubmissions(undefined, effectiveOrgFilter),
        ])
        if (!active) return
        setExams(loadedExams)
        setSubmissions(loadedSubs)
      } catch (err) {
        if (!active) return
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load Mains exams.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [effectiveOrgFilter])

  useEffect(() => {
    const hasPendingStart = exams.some(
      (exam) =>
        exam.startAt &&
        exam.status !== 'closed' &&
        new Date(exam.startAt).getTime() > nowMs,
    )
    const activePending = Boolean(
      activeStudentExam?.startAt &&
        activeStudentExam.status !== 'closed' &&
        new Date(activeStudentExam.startAt).getTime() > nowMs,
    )
    if (!hasPendingStart && !activePending) return
    const timer = window.setInterval(() => {
      setNowMs(Date.now())
    }, 1000)
    return () => window.clearInterval(timer)
  }, [exams, activeStudentExam, nowMs])

  useEffect(() => {
    if (createTrigger > 0 && canManage) {
      openCreateModal()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [createTrigger])

  const filteredExams = useMemo(() => {
    const q = search.trim().toLowerCase()
    return exams.filter((exam) => {
      const effectiveStatus = resolveMainsEffectiveStatus(exam, nowMs)
      const matchesStatus = statusFilter === 'all' || effectiveStatus === statusFilter
      const matchesQuery =
        !q ||
        exam.title.toLowerCase().includes(q) ||
        exam.paperCode.toLowerCase().includes(q) ||
        exam.subject.toLowerCase().includes(q)
      return matchesStatus && matchesQuery
    })
  }, [exams, search, statusFilter, nowMs])

  function getExamSubmissions(examId: string) {
    return submissions.filter((sub) => sub.examId === examId)
  }

  function getMySubmission(examId: string) {
    return submissions.find(
      (sub) =>
        sub.examId === examId &&
        (sub.studentId === user?.id || sub.studentEmail.toLowerCase() === user?.email?.toLowerCase()),
    )
  }

  function openCreateModal() {
    setEditingExamId(null)
    setExamOrgId(
      isSuperAdmin && effectiveOrgFilter !== 'all' ? effectiveOrgFilter : tenantOrgId,
    )
    setTitle('')
    setPaperCode('GS-II')
    setCustomPaperCodeMode(false)
    setSubject('Governance & Polity')
    setCustomSubjectMode(false)
    setDurationMinutes('90')
    setCustomDurationMode(false)
    setStartAt('')
    setDueDate('2026-12-31')
    setStatus('published')
    setInstructions(
      'Write answers on A4/UPSC-margin sheets, number every question clearly, and upload a scanned PDF or page images.',
    )
    setQuestions([createBlankMainsQuestion('Governance & Polity')])
    setFormErrors({})
    setEditorOpen(true)
  }

  function openEditModal(exam: MainsExam) {
    const localStart = toDateTimeLocalValue(exam.startAt)
    setEditingExamId(exam.id)
    setExamOrgId(exam.orgId || tenantOrgId)
    setTitle(exam.title)
    setPaperCode(exam.paperCode)
    setCustomPaperCodeMode(!MAINS_PAPER_CODE_OPTIONS.includes(exam.paperCode))
    setSubject(exam.subject)
    setCustomSubjectMode(!subjectOptions.includes(exam.subject))
    setDurationMinutes(String(exam.durationMinutes))
    setCustomDurationMode(!EXAM_DURATION_OPTIONS.includes(exam.durationMinutes))
    setStartAt(localStart)
    setDueDate(exam.dueDate)
    setStatus(isFutureDateTime(localStart) ? 'scheduled' : exam.status)
    setInstructions(exam.instructions)
    setQuestions(
      exam.questions.length > 0 ? exam.questions : [createBlankMainsQuestion(exam.subject)],
    )
    setFormErrors({})
    setEditorOpen(true)
  }

  function handleStartAtChange(value: string) {
    setStartAt(value)
    if (isFutureDateTime(value)) {
      setStatus('scheduled')
    }
  }

  function handleAddBankQuestions(picked: BankQuestion[]) {
    if (picked.length === 0) return
    const imported: MainsQuestion[] = picked.map((item, idx) => ({
      id: `mq-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      subject: item.subject,
      prompt: item.prompt,
      maxMarks: item.marks || 15,
      wordLimit: item.marks >= 15 ? 250 : 150,
      modelPoints: item.modelAnswer,
    }))
    setQuestions((prev) => {
      const hasOnlyBlank = prev.length === 1 && !prev[0].prompt.trim()
      return hasOnlyBlank ? imported : [...prev, ...imported]
    })
  }

  async function handleSaveExam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const normalizedCode = normalizePaperCode(paperCode)
    const futureStart = isFutureDateTime(startAt)
    const resolvedStatus: MainsExamStatus = futureStart ? 'scheduled' : status
    const payload = {
      title,
      paperCode: normalizedCode,
      subject,
      durationMinutes: Number(durationMinutes),
      startAt: startAt || undefined,
      dueDate,
      questions,
    }
    const validation = validateMainsExamInput(payload)
    if (Object.keys(validation).length > 0) {
      setFormErrors(validation)
      return
    }

    setSavingExam(true)
    setFormErrors({})
    try {
      const targetOrgId = isSuperAdmin ? examOrgId : tenantOrgId
      const targetOrgName =
        orgOptions.find((opt) => opt.id === targetOrgId)?.name || tenantOrgName
      const saved = await mainsExamService.saveExam({
        id: editingExamId ?? `mains-${Date.now()}`,
        orgId: targetOrgId,
        orgName: targetOrgName,
        title: title.trim(),
        paperCode: normalizedCode,
        subject: subject.trim(),
        durationMinutes: Number(durationMinutes),
        startAt: startAt ? new Date(startAt).toISOString() : undefined,
        dueDate,
        instructions: instructions.trim(),
        status: resolvedStatus,
        questions: questions.map((q) => ({
          ...q,
          prompt: q.prompt.trim(),
          subject: q.subject.trim() || subject.trim(),
          modelPoints: q.modelPoints.trim(),
        })),
      })

      setExams((prev) => {
        const exists = prev.some((item) => item.id === saved.id)
        return exists ? prev.map((item) => (item.id === saved.id ? saved : item)) : [saved, ...prev]
      })
      academyWorkspaceService.logActivity({
        actor: user?.full_name || 'Staff',
        role: user?.role?.display_name || (access.heftin_admin ? 'Super Admin' : 'Staff'),
        action: editingExamId ? 'Updated Mains paper' : 'Published Mains paper',
        target: `${saved.paperCode} \u00b7 ${saved.title}`,
        category: 'exams',
      })
      setEditorOpen(false)
      setNotice(`Mains paper "${saved.title}" saved.`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save Mains paper.')
    } finally {
      setSavingExam(false)
    }
  }

  async function handleDeleteExam(exam: MainsExam) {
    try {
      await mainsExamService.deleteExam(exam.id)
      setExams((prev) => prev.filter((item) => item.id !== exam.id))
      setNotice(`Deleted Mains paper "${exam.title}".`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete Mains paper.')
    }
  }

  function openStudentAttempt(exam: MainsExam) {
    const existing = getMySubmission(exam.id)
    setActiveStudentExam(exam)
    setSelectedFiles([])
    setCandidateNotes(existing?.candidateNotes ?? '')
    setUploadError(null)
    setUploadProgress(0)
  }

  function addIncomingFiles(fileList: FileList | File[]) {
    setUploadError(null)
    const incoming = Array.from(fileList)
    if (incoming.length === 0) return

    const nextFiles = [...selectedFiles]
    for (const file of incoming) {
      if (nextFiles.length >= MAX_ANSWER_SHEET_FILES) {
        setUploadError(`You can upload up to ${MAX_ANSWER_SHEET_FILES} answer-sheet files per submission.`)
        break
      }
      const err = validateAnswerSheetFile(file, APP_ENV.maxUploadMb)
      if (err) {
        setUploadError(err)
        continue
      }
      const duplicate = nextFiles.some((f) => f.name === file.name && f.size === file.size)
      if (!duplicate) {
        nextFiles.push(file)
      }
    }
    setSelectedFiles(nextFiles)
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setIsDragging(false)
    if (event.dataTransfer?.files?.length) {
      addIncomingFiles(event.dataTransfer.files)
    }
  }

  async function handleSubmitAnswerSheet(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activeStudentExam || !user) return
    if (selectedFiles.length === 0) {
      setUploadError('Attach at least one PDF or image file of your handwritten answer sheet.')
      return
    }

    setSubmittingSheet(true)
    setUploadError(null)
    setUploadProgress(15)
    try {
      const submission = await mainsExamService.submitAnswerSheets({
        examId: activeStudentExam.id,
        orgId: activeStudentExam.orgId ?? tenantOrgId,
        orgName: activeStudentExam.orgName ?? tenantOrgName,
        studentId: user.id,
        studentName: user.full_name || user.email,
        studentEmail: user.email,
        files: selectedFiles,
        candidateNotes,
        onUploadProgress: (pct) => setUploadProgress(pct),
      })

      setSubmissions((prev) => [
        submission,
        ...prev.filter((item) => !(item.examId === submission.examId && item.studentId === submission.studentId)),
      ])
      setSelectedFiles([])
      setNotice(`Answer sheet uploaded for "${activeStudentExam.title}".`)
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to upload answer sheet.')
    } finally {
      setSubmittingSheet(false)
    }
  }

  function openEvaluationQueue(exam: MainsExam) {
    const examSubs = getExamSubmissions(exam.id)
    setEvalExam(exam)
    setEvalError(null)
    if (examSubs.length > 0) {
      selectSubmissionForGrading(exam, examSubs[0])
    } else {
      setSelectedSubId(null)
      setRubricScores({})
      setEvaluatorFeedback('')
    }
  }

  function selectSubmissionForGrading(exam: MainsExam, submission: MainsSubmission) {
    setSelectedSubId(submission.id)
    const initialScores: Record<string, string> = {}
    for (const q of exam.questions) {
      const existing = submission.questionScores?.[q.id]
      initialScores[q.id] = existing !== undefined ? String(existing) : ''
    }
    setRubricScores(initialScores)
    setEvaluatorFeedback(submission.evaluatorFeedback ?? '')
    setEvalError(null)
  }

  async function handlePublishEvaluation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!evalExam || !selectedSubId) return

    const numericScores: Record<string, number> = {}
    for (const q of evalExam.questions) {
      const val = rubricScores[q.id]
      numericScores[q.id] = val === '' || val === undefined ? Number.NaN : Number(val)
    }

    const rubric = evaluateMainsRubric(evalExam.questions, numericScores)
    if (Object.keys(rubric.errors).length > 0) {
      setEvalError(Object.values(rubric.errors)[0])
      return
    }

    setSavingEval(true)
    setEvalError(null)
    try {
      const updated = await mainsExamService.evaluateSubmission({
        exam: evalExam,
        submissionId: selectedSubId,
        questionScores: numericScores,
        evaluatorName: user?.full_name || 'Faculty Evaluator',
        evaluatorFeedback,
      })

      setSubmissions((prev) => prev.map((sub) => (sub.id === updated.id ? updated : sub)))
      setNotice(
        `Evaluation published for ${updated.studentName} (${updated.totalScore}/${evalExam.totalMarks}).`,
      )
    } catch (err) {
      setEvalError(err instanceof Error ? err.message : 'Unable to save evaluation.')
    } finally {
      setSavingEval(false)
    }
  }

  const activeEvalSubmissions = evalExam ? getExamSubmissions(evalExam.id) : []
  const selectedEvalSub = activeEvalSubmissions.find((s) => s.id === selectedSubId) ?? null
  const activeStudentSub = activeStudentExam ? getMySubmission(activeStudentExam.id) : null

  const draftTotalMarks = useMemo(() => calculateMainsTotalMarks(questions), [questions])

  const liveEvalSummary = useMemo(() => {
    if (!evalExam) return null
    const parsed: Record<string, number> = {}
    for (const q of evalExam.questions) {
      const v = Number(rubricScores[q.id])
      if (Number.isFinite(v)) parsed[q.id] = v
    }
    const sum = Object.values(parsed).reduce((acc, n) => acc + n, 0)
    const maxTotal = evalExam.totalMarks || calculateMainsTotalMarks(evalExam.questions)
    const pct = maxTotal > 0 ? Math.round((sum / maxTotal) * 1000) / 10 : 0
    return { sum: Math.round(sum * 100) / 100, maxTotal, pct }
  }, [evalExam, rubricScores])

  return (
    <div className="space-y-6">
      {notice && <Alert variant="success">{notice}</Alert>}
      {errorMsg && <Alert variant="error">{errorMsg}</Alert>}

      <Card className="space-y-6 p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Mains papers (e.g. GS-II, Ethics)..."
              aria-label="Search Mains papers"
              className="h-9 pl-8 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 rounded-md border border-border bg-surface p-1.5">
              {(['all', 'published', 'scheduled', 'closed'] as const).map((tab) => (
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
            {canManage && (
              <Button size="sm" onClick={openCreateModal}>
                <Plus size={14} className="mr-1.5" />
                New Mains Paper
              </Button>
            )}
          </div>
        </div>

        {loading ? (
          <AsyncState state="loading" title="Loading Mains subjective papers..." />
        ) : filteredExams.length === 0 ? (
          <AsyncState
            state="empty"
            title="No Mains subjective papers found"
            description={
              canManage
                ? 'Create a Mains subjective paper with word limits and answer-sheet upload evaluation.'
                : 'No Mains subjective papers match your current filter.'
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Paper</TableHead>
                <TableHead>Structure & Due Date</TableHead>
                <TableHead>{canManage ? 'Submissions' : 'Your Status'}</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredExams.map((exam) => {
                const examSubs = getExamSubmissions(exam.id)
                const pendingCount = examSubs.filter((s) => s.status !== 'evaluated').length
                const mySub = getMySubmission(exam.id)
                const effectiveStatus = resolveMainsEffectiveStatus(exam, nowMs)
                const countdown = formatCountdown(exam.startAt, nowMs)
                const lockedByTimer = effectiveStatus === 'scheduled' && !countdown.hasStarted

                return (
                  <TableRow key={exam.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-primary-soft px-1.5 py-0.5 text-[11px] font-bold text-primary-dark">
                          {exam.paperCode}
                        </span>
                        <p className="font-medium text-foreground-strong">{exam.title}</p>
                      </div>
                      <p className="mt-0.5 text-xs text-muted">
                        {exam.subject}
                        {isSuperAdmin && effectiveOrgFilter === 'all' && exam.orgName
                          ? ` \u00b7 ${exam.orgName}`
                          : ''}
                      </p>
                    </TableCell>
                    <TableCell className="text-xs text-muted">
                      <p className="font-medium text-foreground">
                        {exam.questions.length} Qs {'\u00b7'} {exam.totalMarks} marks {'\u00b7'} {exam.durationMinutes} min
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-[11px]">
                        <Clock size={11} aria-hidden="true" />
                        Due {exam.dueDate}
                      </p>
                      {exam.startAt && (
                        <p
                          className={`mt-0.5 text-[11px] font-medium ${
                            lockedByTimer ? 'text-amber-700' : 'text-emerald-700'
                          }`}
                        >
                          {lockedByTimer
                            ? `${countdown.label} (${formatExamStartDateTime(exam.startAt)})`
                            : `Opened ${formatExamStartDateTime(exam.startAt)}`}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-xs">
                      {canManage ? (
                        <div>
                          <p className="font-medium text-foreground-strong">
                            {examSubs.length} uploaded
                          </p>
                          <p className="text-[11px] text-muted">
                            {pendingCount > 0 ? `${pendingCount} awaiting grading` : 'All evaluated'}
                          </p>
                        </div>
                      ) : mySub ? (
                        mySub.status === 'evaluated' ? (
                          <div className="space-y-0.5">
                            <StatusPill tone="active">
                              Evaluated {'\u00b7'} {mySub.totalScore}/{exam.totalMarks}
                            </StatusPill>
                            <p className="text-[11px] text-muted">{mySub.files.length} file(s)</p>
                          </div>
                        ) : (
                          <div className="space-y-0.5">
                            <StatusPill tone="warning">Submitted {'\u00b7'} Under review</StatusPill>
                            <p className="text-[11px] text-muted">{mySub.files.length} file(s)</p>
                          </div>
                        )
                      ) : (
                        <span className="text-muted">Not submitted</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusPill
                        tone={
                          effectiveStatus === 'published'
                            ? 'active'
                            : effectiveStatus === 'scheduled'
                              ? 'warning'
                              : 'neutral'
                        }
                      >
                        {effectiveStatus}
                      </StatusPill>
                    </TableCell>
                    <TableCell className="text-right">
                      {canManage ? (
                        <div className="flex justify-end gap-2.5">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEvaluationQueue(exam)}
                          >
                            Evaluate ({examSubs.length})
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => openEditModal(exam)}>
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Delete ${exam.title}`}
                            onClick={() => void handleDeleteExam(exam)}
                          >
                            <Trash2 size={14} className="text-danger" />
                          </Button>
                        </div>
                      ) : (
                        <Button
                          size="sm"
                          variant={lockedByTimer && !mySub ? 'outline' : 'primary'}
                          disabled={lockedByTimer && !mySub}
                          onClick={() => openStudentAttempt(exam)}
                        >
                          <FileUp size={13} className="mr-1.5" />
                          {mySub?.status === 'evaluated'
                            ? 'View Scorecard'
                            : mySub
                              ? 'View / Re-upload'
                              : lockedByTimer
                                ? countdown.label || 'Scheduled'
                                : 'Attempt & Upload'}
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

      {/* Staff Create / Edit Mains Paper Modal */}
      <Dialog
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editingExamId ? 'Edit Mains Subjective Paper' : 'Create Mains Subjective Paper'}
        className="max-w-3xl"
      >
        <form onSubmit={(e) => void handleSaveExam(e)} className="space-y-6">
          {formErrors.questions && <Alert variant="error">{formErrors.questions}</Alert>}

          {isSuperAdmin && orgOptions.length > 0 && (
            <FormField label="Organisation *" htmlFor="mains-org">
              <Select
                id="mains-org"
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

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <FormField
                label="Paper title *"
                htmlFor="mains-title"
                error={formErrors.title}
                hint={EXAM_NAME_FORMAT_HINT}
              >
                <Input
                  id="mains-title"
                  placeholder="e.g. UPSC Mains GS Paper II Full Length Test"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </FormField>
            </div>
            <FormField
              label="Paper code *"
              htmlFor={customPaperCodeMode ? 'mains-code' : 'mains-code-select'}
              error={formErrors.paperCode}
              hint={customPaperCodeMode ? PAPER_CODE_FORMAT_HINT : undefined}
            >
              <div className="space-y-2">
                <Select
                  id="mains-code-select"
                  value={customPaperCodeMode ? '__custom__' : paperCode}
                  onChange={(e) => {
                    if (e.target.value === '__custom__') {
                      setCustomPaperCodeMode(true)
                      setPaperCode('')
                    } else {
                      setCustomPaperCodeMode(false)
                      setPaperCode(e.target.value)
                    }
                  }}
                >
                  {MAINS_PAPER_CODE_OPTIONS.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                  <option value="__custom__">Custom code...</option>
                </Select>
                {customPaperCodeMode && (
                  <Input
                    id="mains-code"
                    placeholder="GS-II"
                    value={paperCode}
                    onChange={(e) => setPaperCode(e.target.value.toUpperCase())}
                    required
                  />
                )}
              </div>
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField
              label="Subject *"
              htmlFor={customSubjectMode ? 'mains-subj' : 'mains-subj-select'}
              error={formErrors.subject}
              hint={customSubjectMode ? EXAM_NAME_FORMAT_HINT : undefined}
            >
              <div className="space-y-2">
                <Select
                  id="mains-subj-select"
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
                    id="mains-subj"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Enter custom subject..."
                    required
                  />
                )}
              </div>
            </FormField>
            <FormField
              label="Duration (min) *"
              htmlFor={customDurationMode ? 'mains-dur' : 'mains-dur-select'}
              error={formErrors.durationMinutes}
            >
              <div className="space-y-2">
                <Select
                  id="mains-dur-select"
                  value={customDurationMode ? '__custom__' : String(Number(durationMinutes))}
                  onChange={(e) => {
                    if (e.target.value === '__custom__') {
                      setCustomDurationMode(true)
                    } else {
                      setCustomDurationMode(false)
                      setDurationMinutes(e.target.value)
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
                    id="mains-dur"
                    type="number"
                    min={15}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                    required
                  />
                )}
              </div>
            </FormField>
            <FormField label="Submission deadline" htmlFor="mains-due">
              <Input
                id="mains-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <FormField
                label="Paper start timer (optional)"
                htmlFor="mains-start"
                error={formErrors.startAt}
                hint={
                  startAt && isFutureDateTime(startAt)
                    ? 'Future start timer set. Status automatically switches to Scheduled until start time.'
                    : 'Optional start date & time. Future start times automatically set status to Scheduled.'
                }
              >
                <div className="flex items-center gap-2">
                  <Input
                    id="mains-start"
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
                        if (status === 'scheduled') setStatus('published')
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
              htmlFor="mains-status"
              hint={
                isFutureDateTime(startAt)
                  ? 'Locked to Scheduled by active start timer.'
                  : undefined
              }
            >
              <Select
                id="mains-status"
                value={isFutureDateTime(startAt) ? 'scheduled' : status}
                disabled={isFutureDateTime(startAt)}
                onChange={(e) => setStatus(e.target.value as MainsExamStatus)}
              >
                <option value="published">Published</option>
                <option value="scheduled">Scheduled</option>
                <option value="closed">Closed</option>
              </Select>
            </FormField>
          </div>

          <FormField label="Answer-sheet upload instructions" htmlFor="mains-inst">
            <textarea
              id="mains-inst"
              rows={2}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className={TEXTAREA_CLASS}
            />
          </FormField>

          <div className="space-y-4 border-t border-border pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-semibold text-foreground-strong">
                Subjective Questions ({questions.length}) {'\u00b7'} Total {draftTotalMarks} marks
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setQuestions((prev) => [...prev, createBlankMainsQuestion(subject)])}
              >
                <Plus size={13} className="mr-1" />
                Add question
              </Button>
            </div>

            <QuestionBankPicker
              questionType="mains_descriptive"
              orgId={isSuperAdmin ? examOrgId : tenantOrgId}
              isSuperAdmin={isSuperAdmin}
              existingPrompts={questions.map((q) => q.prompt)}
              onAddQuestions={handleAddBankQuestions}
            />

            {questions.map((q, index) => (
              <div key={q.id} className="space-y-4 rounded-lg border border-border bg-surface p-5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>Question {index + 1}</span>
                  {questions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setQuestions((prev) => prev.filter((item) => item.id !== q.id))}
                      className="text-danger hover:underline"
                    >
                      Remove
                    </button>
                  )}
                </div>

                <textarea
                  rows={3}
                  placeholder="Enter full descriptive / analytical question prompt..."
                  value={q.prompt}
                  onChange={(e) =>
                    setQuestions((prev) =>
                      prev.map((item) => (item.id === q.id ? { ...item, prompt: e.target.value } : item)),
                    )
                  }
                  className={TEXTAREA_CLASS}
                />

                <div className="grid gap-4 sm:grid-cols-3">
                  <FormField label="Sub-topic" htmlFor={`mq-sub-${q.id}`}>
                    <Input
                      id={`mq-sub-${q.id}`}
                      value={q.subject}
                      onChange={(e) =>
                        setQuestions((prev) =>
                          prev.map((item) =>
                            item.id === q.id ? { ...item, subject: e.target.value } : item,
                          ),
                        )
                      }
                    />
                  </FormField>
                  <FormField label="Max marks *" htmlFor={`mq-marks-${q.id}`}>
                    <Input
                      id={`mq-marks-${q.id}`}
                      type="number"
                      min={1}
                      step="0.5"
                      value={q.maxMarks}
                      onChange={(e) =>
                        setQuestions((prev) =>
                          prev.map((item) =>
                            item.id === q.id ? { ...item, maxMarks: Number(e.target.value) } : item,
                          ),
                        )
                      }
                    />
                  </FormField>
                  <FormField label="Word limit *" htmlFor={`mq-words-${q.id}`}>
                    <Input
                      id={`mq-words-${q.id}`}
                      type="number"
                      min={50}
                      step={25}
                      value={q.wordLimit}
                      onChange={(e) =>
                        setQuestions((prev) =>
                          prev.map((item) =>
                            item.id === q.id ? { ...item, wordLimit: Number(e.target.value) } : item,
                          ),
                        )
                      }
                    />
                  </FormField>
                </div>

                <textarea
                  rows={2}
                  placeholder="Evaluator rubric / model value points (visible to faculty during grading)..."
                  value={q.modelPoints}
                  onChange={(e) =>
                    setQuestions((prev) =>
                      prev.map((item) =>
                        item.id === q.id ? { ...item, modelPoints: e.target.value } : item,
                      ),
                    )
                  }
                  className={TEXTAREA_CLASS}
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-3 border-t border-border pt-4">
            <Button type="button" variant="outline" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingExam}>
              Save Mains paper
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Student Mains Paper & Answer-Sheet Upload Modal */}
      <Dialog
        open={Boolean(activeStudentExam)}
        onClose={() => setActiveStudentExam(null)}
        title={
          activeStudentExam
            ? `${activeStudentExam.paperCode} \u00b7 ${activeStudentExam.title}`
            : 'Mains Paper'
        }
        className="max-w-3xl"
      >
        {activeStudentExam && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3.5 text-xs">
              <div className="space-y-1">
                <p className="font-semibold text-foreground-strong">{activeStudentExam.subject}</p>
                <p className="text-muted">
                  {activeStudentExam.questions.length} Questions {'\u00b7'} {activeStudentExam.totalMarks}{' '}
                  Marks {'\u00b7'} {activeStudentExam.durationMinutes} min {'\u00b7'} Due {activeStudentExam.dueDate}
                </p>
              </div>
              {activeStudentSub && (
                <StatusPill tone={activeStudentSub.status === 'evaluated' ? 'active' : 'warning'}>
                  {activeStudentSub.status === 'evaluated'
                    ? `Score: ${activeStudentSub.totalScore} / ${activeStudentExam.totalMarks}`
                    : 'Answer sheet submitted'}
                </StatusPill>
              )}
            </div>

            {activeStudentExam.instructions && (
              <p className="rounded-lg border border-primary/20 bg-primary-soft/40 px-4 py-3 text-xs leading-relaxed text-foreground">
                <strong className="font-semibold text-primary-dark">Instructions:</strong>{' '}
                {activeStudentExam.instructions}
              </p>
            )}

            {/* Evaluated Scorecard Banner */}
            {activeStudentSub?.status === 'evaluated' && (
              <div className="space-y-3.5 rounded-lg border border-emerald-200 bg-emerald-50/70 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-emerald-800">
                    <CheckCircle2 size={18} />
                    <span className="text-sm font-semibold">Faculty Evaluation Published</span>
                  </div>
                  <span className="text-base font-bold text-emerald-900">
                    {activeStudentSub.totalScore} / {activeStudentExam.totalMarks} marks (
                    {Math.round(
                      ((activeStudentSub.totalScore ?? 0) / activeStudentExam.totalMarks) * 1000,
                    ) / 10}
                    %)
                  </span>
                </div>
                {activeStudentSub.evaluatorFeedback && (
                  <p className="text-xs leading-relaxed text-emerald-950">
                    <strong>Evaluator remarks ({activeStudentSub.evaluatorName}):</strong>{' '}
                    {activeStudentSub.evaluatorFeedback}
                  </p>
                )}
              </div>
            )}

            {/* Question Prompts */}
            <div className="space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
                Question Paper
              </h3>
              {activeStudentExam.questions.map((q, idx) => {
                const awarded = activeStudentSub?.questionScores?.[q.id]
                return (
                  <div key={q.id} className="rounded-lg border border-border bg-card p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-primary-dark">
                        Q{idx + 1}. {q.subject}
                      </span>
                      <span className="text-muted">
                        {q.wordLimit} words {'\u00b7'} {q.maxMarks} marks
                        {awarded !== undefined && (
                          <strong className="ml-2 text-emerald-700">
                            Awarded: {awarded}/{q.maxMarks}
                          </strong>
                        )}
                      </span>
                    </div>
                    <p className="mt-2.5 whitespace-pre-wrap text-sm leading-relaxed text-foreground-strong">
                      {q.prompt}
                    </p>
                  </div>
                )
              })}
            </div>

            {/* Already Uploaded Answer Sheets */}
            {activeStudentSub && activeStudentSub.files.length > 0 && (
              <div className="space-y-3 rounded-lg border border-border bg-surface p-4">
                <p className="text-xs font-semibold text-foreground-strong">
                  Uploaded Answer Sheet ({activeStudentSub.files.length} file
                  {activeStudentSub.files.length > 1 ? 's' : ''})
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {activeStudentSub.files.map((file) => (
                    <div
                      key={file.id}
                      className="flex items-center justify-between gap-3 rounded-md border border-border bg-card px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {file.mimeType.startsWith('image/') ? (
                          <FileImage size={15} className="shrink-0 text-primary" />
                        ) : (
                          <FileText size={15} className="shrink-0 text-primary" />
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-medium text-foreground-strong">{file.name}</p>
                          <p className="text-[11px] text-muted">{formatFileSize(file.sizeBytes)}</p>
                        </div>
                      </div>
                      {file.previewUrl && (
                        <a
                          href={file.previewUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                        >
                          <Eye size={12} />
                          Preview
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Answer-Sheet Upload Form (allowed when not yet evaluated) */}
            {activeStudentSub?.status !== 'evaluated' && (
              <form
                onSubmit={(e) => void handleSubmitAnswerSheet(e)}
                className="space-y-5 border-t border-border pt-5"
              >
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
                  {activeStudentSub ? 'Replace Answer Sheet' : 'Upload Handwritten Answer Sheet'}
                </h3>

                {uploadError && <Alert variant="error">{uploadError}</Alert>}

                <div
                  onDragOver={(e) => {
                    e.preventDefault()
                    setIsDragging(true)
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed px-6 py-8 text-center transition-colors ${
                    isDragging
                      ? 'border-primary bg-primary-soft/40'
                      : 'border-border bg-surface hover:border-primary/50'
                  }`}
                >
                  <UploadCloud size={28} className="text-primary" aria-hidden="true" />
                  <p className="mt-3 text-sm font-medium text-foreground-strong">
                    Drag & drop your scanned PDF or page images here
                  </p>
                  <p className="mt-1.5 text-xs text-muted">
                    Accepted: {ALLOWED_ANSWER_SHEET_EXTENSIONS.join(', ')} {'\u00b7'} Max {APP_ENV.maxUploadMb}{' '}
                    MB per file {'\u00b7'} Up to {MAX_ANSWER_SHEET_FILES} files
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      if (e.target.files) addIncomingFiles(e.target.files)
                      e.target.value = ''
                    }}
                    className="sr-only"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-4"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Select answer-sheet files
                  </Button>
                </div>

                {selectedFiles.length > 0 && (
                  <div className="space-y-2.5">
                    <p className="text-xs font-medium text-foreground-strong">
                      Ready to upload ({selectedFiles.length})
                    </p>
                    <ul className="space-y-2">
                      {selectedFiles.map((file, idx) => (
                        <li
                          key={`${file.name}-${file.size}-${idx}`}
                          className="flex items-center justify-between gap-3 rounded-md border border-border bg-card px-4 py-3 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            {file.type.startsWith('image/') ? (
                              <FileImage size={15} className="shrink-0 text-primary" />
                            ) : (
                              <FileText size={15} className="shrink-0 text-primary" />
                            )}
                            <span className="truncate font-medium text-foreground-strong">
                              {file.name}
                            </span>
                            <span className="shrink-0 text-muted">({formatFileSize(file.size)})</span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label={`Remove ${file.name}`}
                            className="rounded p-1.5 text-muted hover:bg-surface hover:text-danger"
                          >
                            <X size={14} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <FormField label="Notes for faculty evaluator (optional)" htmlFor="candidate-notes">
                  <textarea
                    id="candidate-notes"
                    rows={2}
                    placeholder="Mention time taken, optional approach, or page ordering notes..."
                    value={candidateNotes}
                    onChange={(e) => setCandidateNotes(e.target.value)}
                    className={TEXTAREA_CLASS}
                  />
                </FormField>

                {submittingSheet && uploadProgress > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[11px] text-muted">
                      <span>Uploading answer sheet...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
                      <div
                        className="h-full bg-primary transition-all"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-3 border-t border-border pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setActiveStudentExam(null)}
                  >
                    Close
                  </Button>
                  <Button
                    type="submit"
                    loading={submittingSheet}
                    disabled={selectedFiles.length === 0}
                  >
                    Submit Answer Sheet
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}
      </Dialog>

      {/* Staff Evaluation Queue & Rubric Grading Modal */}
      <Dialog
        open={Boolean(evalExam)}
        onClose={() => setEvalExam(null)}
        title={evalExam ? `Evaluate Submissions \u00b7 ${evalExam.paperCode}` : 'Evaluate Submissions'}
        className="max-w-4xl"
      >
        {evalExam && (
          <div className="space-y-6">
            {activeEvalSubmissions.length === 0 ? (
              <AsyncState
                state="empty"
                title="No answer sheets uploaded yet"
                description="Student answer-sheet uploads will appear here for rubric-based grading."
              />
            ) : (
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="space-y-3 lg:col-span-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                    Submissions ({activeEvalSubmissions.length})
                  </p>
                  <div className="space-y-2.5">
                    {activeEvalSubmissions.map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => selectSubmissionForGrading(evalExam, sub)}
                        className={`w-full rounded-lg border p-4 text-left transition-colors ${
                          selectedSubId === sub.id
                            ? 'border-primary bg-primary-soft/50'
                            : 'border-border bg-card hover:bg-surface'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-xs font-semibold text-foreground-strong">
                            {sub.studentName}
                          </p>
                          <StatusPill tone={sub.status === 'evaluated' ? 'active' : 'warning'}>
                            {sub.status === 'evaluated'
                              ? `${sub.totalScore}/${evalExam.totalMarks}`
                              : 'Pending'}
                          </StatusPill>
                        </div>
                        <p className="mt-1 truncate text-[11px] text-muted">{sub.studentEmail}</p>
                        <p className="mt-1.5 text-[11px] text-muted">
                          {sub.files.length} file(s) {'\u00b7'}{' '}
                          {new Date(sub.submittedAt).toLocaleDateString()}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-8">
                  {selectedEvalSub && (
                    <form
                      onSubmit={(e) => void handlePublishEvaluation(e)}
                      className="space-y-6 rounded-lg border border-border bg-surface p-6"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                        <div className="space-y-0.5">
                          <p className="text-sm font-semibold text-foreground-strong">
                            {selectedEvalSub.studentName}
                          </p>
                          <p className="text-xs text-muted">{selectedEvalSub.studentEmail}</p>
                        </div>
                        {liveEvalSummary && (
                          <div className="text-right">
                            <p className="text-sm font-bold text-primary-dark">
                              {liveEvalSummary.sum} / {liveEvalSummary.maxTotal} marks
                            </p>
                            <p className="text-[11px] text-muted">{liveEvalSummary.pct}%</p>
                          </div>
                        )}
                      </div>

                      {evalError && <Alert variant="error">{evalError}</Alert>}

                      {/* Uploaded Files Inspection */}
                      <div className="space-y-3">
                        <p className="text-xs font-semibold text-foreground-strong">
                          Uploaded Answer Sheets
                        </p>
                        <div className="grid gap-3 sm:grid-cols-2">
                          {selectedEvalSub.files.map((file) => (
                            <div
                              key={file.id}
                              className="space-y-2.5 rounded-lg border border-border bg-card p-3.5 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate font-medium text-foreground-strong">
                                  {file.name}
                                </span>
                                {file.previewUrl && (
                                  <a
                                    href={file.previewUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="shrink-0 font-medium text-primary hover:underline"
                                  >
                                    Open
                                  </a>
                                )}
                              </div>
                              <p className="text-[11px] text-muted">
                                {file.mimeType} {'\u00b7'} {formatFileSize(file.sizeBytes)}
                              </p>
                              {file.previewUrl && file.mimeType.startsWith('image/') && (
                                <img
                                  src={file.previewUrl}
                                  alt={file.name}
                                  className="max-h-36 w-full rounded border border-border object-cover"
                                />
                              )}
                            </div>
                          ))}
                        </div>
                        {selectedEvalSub.candidateNotes && (
                          <p className="rounded-md border border-border bg-card px-4 py-3 text-xs leading-relaxed text-muted">
                            <strong className="text-foreground">Candidate note:</strong>{' '}
                            {selectedEvalSub.candidateNotes}
                          </p>
                        )}
                      </div>

                      {/* Per-Question Rubric Marks */}
                      <div className="space-y-3.5">
                        <p className="text-xs font-semibold text-foreground-strong">
                          Question-wise Rubric Scoring
                        </p>
                        {evalExam.questions.map((q, idx) => (
                          <div
                            key={q.id}
                            className="space-y-2.5 rounded-lg border border-border bg-card p-4"
                          >
                            <div className="flex items-start justify-between gap-4">
                              <div className="min-w-0 flex-1 space-y-1.5">
                                <p className="text-xs font-semibold text-foreground-strong">
                                  Q{idx + 1}. {q.subject} ({q.wordLimit} words)
                                </p>
                                <p className="text-xs leading-relaxed text-muted">{q.prompt}</p>
                                {q.modelPoints && (
                                  <p className="pt-0.5 text-[11px] leading-relaxed text-primary-dark">
                                    <strong>Rubric pointers:</strong> {q.modelPoints}
                                  </p>
                                )}
                              </div>
                              <div className="w-24 shrink-0">
                                <label
                                  htmlFor={`score-${q.id}`}
                                  className="block text-[11px] font-medium text-muted"
                                >
                                  Marks / {q.maxMarks}
                                </label>
                                <Input
                                  id={`score-${q.id}`}
                                  type="number"
                                  min={0}
                                  max={q.maxMarks}
                                  step="0.5"
                                  value={rubricScores[q.id] ?? ''}
                                  onChange={(e) =>
                                    setRubricScores((prev) => ({
                                      ...prev,
                                      [q.id]: e.target.value,
                                    }))
                                  }
                                  className="mt-1.5 h-8 text-xs"
                                  required
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      <FormField label="Evaluator feedback & improvement advice" htmlFor="eval-fb">
                        <textarea
                          id="eval-fb"
                          rows={3}
                          placeholder="Provide structured feedback on introduction, body arguments, diagrams/citations, and conclusion..."
                          value={evaluatorFeedback}
                          onChange={(e) => setEvaluatorFeedback(e.target.value)}
                          className={TEXTAREA_CLASS}
                        />
                      </FormField>

                      <div className="flex justify-end gap-3 border-t border-border pt-4">
                        <Button type="button" variant="outline" onClick={() => setEvalExam(null)}>
                          Close
                        </Button>
                        <Button type="submit" loading={savingEval}>
                          Publish Evaluation
                        </Button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </Dialog>
    </div>
  )
}
