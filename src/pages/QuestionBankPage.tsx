import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  BookmarkCheck,
  Building2,
  CheckCircle2,
  Copy,
  Eye,
  FileDown,
  FileSpreadsheet,
  KeyRound,
  Layers,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react'
import { AppLayout } from '@/layouts/AppLayout'
import { Alert } from '@/components/ui/Alert'
import { AsyncState } from '@/components/ui/AsyncState'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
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
  MetricCard,
  SectionHeader,
  StatusPill,
  WorkspaceHeader,
  WorkspaceTabs,
} from '@/components/dashboard/DashboardPrimitives'
import { useAuth } from '@/contexts/useAuth'
import { getApiState, type ApiStateKind } from '@/lib/api-state'
import { getErrorMessage } from '@/lib/axios'
import { exportQuestionsToPdf } from '@/lib/pdf-export'
import { RIGHTS } from '@/lib/rights'
import { academyWorkspaceService } from '@/services/academy-workspace.service'
import { organizationService } from '@/services/organization.service'
import { questionService, toSubjectCode } from '@/services/question.service'
import type { OrganizationOut } from '@/types/organization'
import type {
  QuestionDifficulty,
  QuestionGroup,
  QuestionImportItem,
  QuestionImportResult,
  QuestionRecord,
  QuestionType,
} from '@/types/question'

const TEXTAREA_CLASS =
  'w-full resize-y rounded-md border border-border bg-surface-elevated px-3 py-2 text-sm text-foreground outline-none transition-colors focus:border-ring focus:ring-2 focus:ring-ring/20'

const PYQ_EXAM_PRESETS = [
  'UPSC Prelims',
  'UPSC Mains',
  'JEE Main',
  'JEE Advanced',
  'NEET UG',
  'SSC CGL',
  'State PSC',
] as const

function optionLetter(index: number): string {
  return String.fromCharCode(65 + index)
}

function formatPyqBadge(q: QuestionRecord): string {
  if (!q.isPyq) return ''
  const parts = ['PYQ']
  if (q.pyqExam) parts.push(q.pyqExam)
  if (q.pyqYear) parts.push(String(q.pyqYear))
  return parts.join(' \u00b7 ')
}

export function QuestionBankPage() {
  const { user, access, hasRight, subjects: authSubjects } = useAuth()
  const isSuperAdmin = access.heftin_admin
  const canAuthor =
    !isSuperAdmin &&
    !access.student &&
    (access.org_admin ||
      hasRight(RIGHTS.TESTS_PUBLISH) ||
      hasRight(RIGHTS.MATERIAL_EDIT))
  const canEdit = canAuthor
  const tenantOrgId = user?.organization?.id ?? 'heftin-academy-test-org'
  const tenantOrgName =
    user?.organization?.display_name || user?.organization?.name || 'Heftin Academy Test Organization'

  const [activeTab, setActiveTab] = useState<'questions' | 'groups'>('questions')
  const [questions, setQuestions] = useState<QuestionRecord[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [groups, setGroups] = useState<QuestionGroup[]>([])
  const [groupsLoading, setGroupsLoading] = useState(false)
  const [topicSuggestions, setTopicSuggestions] = useState<string[]>([])
  const [loadState, setLoadState] = useState<ApiStateKind | 'ready'>('loading')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [orgs, setOrgs] = useState<OrganizationOut[]>([])

  const [orgFilter, setOrgFilter] = useState<string>(() => (isSuperAdmin ? 'all' : tenantOrgId))
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<'all' | QuestionType>('all')
  const [diffFilter, setDiffFilter] = useState<'all' | QuestionDifficulty>('all')
  const [subjectFilter, setSubjectFilter] = useState<string>('all')
  const [pyqFilter, setPyqFilter] = useState<'all' | 'pyq' | 'non_pyq'>('all')

  const [notice, setNotice] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const [deletingQuestion, setDeletingQuestion] = useState<QuestionRecord | null>(null)
  const [deleting, setDeleting] = useState(false)

  const [previewQuestion, setPreviewQuestion] = useState<QuestionRecord | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [questionOrgId, setQuestionOrgId] = useState<string>(tenantOrgId)
  const [type, setType] = useState<QuestionType>('prelims_mcq')
  const [subject, setSubject] = useState('Indian Polity')
  const [useCustomSubject, setUseCustomSubject] = useState(false)
  const [topic, setTopic] = useState('')
  const [difficulty, setDifficulty] = useState<QuestionDifficulty>('medium')
  const [marks, setMarks] = useState('2')
  const [prompt, setPrompt] = useState('')
  const [options, setOptions] = useState<string[]>(['', '', '', ''])
  const [correctIndex, setCorrectIndex] = useState(0)
  const [modelAnswer, setModelAnswer] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [savingQuestion, setSavingQuestion] = useState(false)

  const [answerKeyTarget, setAnswerKeyTarget] = useState<QuestionRecord | null>(null)
  const [answerKeyIndex, setAnswerKeyIndex] = useState(0)
  const [answerKeyText, setAnswerKeyText] = useState('')
  const [answerKeyError, setAnswerKeyError] = useState<string | null>(null)
  const [savingAnswerKey, setSavingAnswerKey] = useState(false)

  const [pyqTarget, setPyqTarget] = useState<QuestionRecord | null>(null)
  const [pyqIsPyq, setPyqIsPyq] = useState(true)
  const [pyqYear, setPyqYear] = useState(String(new Date().getFullYear() - 1))
  const [pyqExam, setPyqExam] = useState('UPSC Prelims')
  const [pyqPaper, setPyqPaper] = useState('')
  const [pyqError, setPyqError] = useState<string | null>(null)
  const [savingPyq, setSavingPyq] = useState(false)

  const [selectedGroupId, setSelectedGroupId] = useState<string>('')

  const [groupModalOpen, setGroupModalOpen] = useState(false)
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null)
  const [groupSubject, setGroupSubject] = useState('General Studies')
  const [groupTitle, setGroupTitle] = useState('')
  const [groupPassage, setGroupPassage] = useState('')
  const [groupError, setGroupError] = useState<string | null>(null)
  const [savingGroup, setSavingGroup] = useState(false)

  const [importModalOpen, setImportModalOpen] = useState(false)
  const [importSubject, setImportSubject] = useState('Indian Polity')
  const [importJson, setImportJson] = useState('')
  const [importResult, setImportResult] = useState<QuestionImportResult | null>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)

  const loadQuestions = useCallback(async () => {
    if (isSuperAdmin) {
      setLoadState('forbidden')
      return
    }
    setLoadState('loading')
    setLoadError(null)
    try {
      const page = await questionService.listQuestionsPage({
        organization_id: tenantOrgId,
      })
      setQuestions(page.items)
      setTotalCount(page.total)
      setLoadState('ready')
    } catch (err) {
      const apiState = getApiState(err)
      setLoadState(apiState)
      if (apiState !== 'forbidden') {
        setLoadError(getErrorMessage(err, 'Failed to load question bank.'))
      }
    }
  }, [isSuperAdmin, tenantOrgId])

  useEffect(() => {
    void loadQuestions()
  }, [loadQuestions])

  const loadGroups = useCallback(async () => {
    if (isSuperAdmin) return
    setGroupsLoading(true)
    try {
      const page = await questionService.listGroups({ limit: 100 })
      setGroups(page.items)
    } catch {
      setGroups([])
    } finally {
      setGroupsLoading(false)
    }
  }, [isSuperAdmin])

  useEffect(() => {
    void loadGroups()
  }, [loadGroups])

  useEffect(() => {
    if (!modalOpen || !subject.trim()) {
      setTopicSuggestions([])
      return
    }
    let active = true
    questionService
      .listTopics(toSubjectCode(subject))
      .then((list) => {
        if (active) setTopicSuggestions(list)
      })
      .catch(() => {
        if (active) setTopicSuggestions([])
      })
    return () => {
      active = false
    }
  }, [modalOpen, subject])

  useEffect(() => {
    if (!isSuperAdmin) {
      setOrgFilter(tenantOrgId)
      return
    }
    organizationService
      .listOrgs()
      .then((list) => setOrgs(list))
      .catch(() => setOrgs([]))
  }, [isSuperAdmin, tenantOrgId])

  const organizationOptions = useMemo(() => {
    const map = new Map<string, string>()
    orgs.forEach((o) => map.set(o.id, o.name))
    questions.forEach((q) => {
      if (q.orgId && !map.has(q.orgId)) {
        map.set(q.orgId, q.orgName || q.orgId)
      }
    })
    if (!map.has(tenantOrgId)) {
      map.set(tenantOrgId, tenantOrgName)
    }
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [orgs, questions, tenantOrgId, tenantOrgName])

  const orgScopedQuestions = useMemo(() => {
    if (!isSuperAdmin) {
      return questions.filter((item) => item.orgId === tenantOrgId)
    }
    if (orgFilter === 'all') return questions
    return questions.filter((item) => item.orgId === orgFilter)
  }, [questions, isSuperAdmin, orgFilter, tenantOrgId])

  const subjectOptions = useMemo(() => {
    const unique = new Set<string>()
    orgScopedQuestions.forEach((item) => {
      if (item.subject.trim()) unique.add(item.subject.trim())
    })
    return Array.from(unique).sort((a, b) => a.localeCompare(b))
  }, [orgScopedQuestions])

  const modalSubjectChoices = useMemo(() => {
    const unique = new Set<string>()
    authSubjects.forEach((s) => {
      if (s.display_name?.trim()) unique.add(s.display_name.trim())
    })
    subjectOptions.forEach((s) => unique.add(s))
    ;[
      'Physics',
      'Chemistry',
      'Mathematics',
      'Biology',
      'General Studies',
      'Indian Polity',
      'Indian Economy',
      'Modern Indian History',
      'Governance & Ethics',
    ].forEach((s) => unique.add(s))
    return Array.from(unique).sort((a, b) => a.localeCompare(b))
  }, [authSubjects, subjectOptions])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return orgScopedQuestions.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false
      if (diffFilter !== 'all' && item.difficulty !== diffFilter) return false
      if (subjectFilter !== 'all' && item.subject !== subjectFilter) return false
      if (pyqFilter === 'pyq' && !item.isPyq) return false
      if (pyqFilter === 'non_pyq' && item.isPyq) return false
      return (
        !q ||
        item.prompt.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        item.topic.toLowerCase().includes(q) ||
        item.orgName.toLowerCase().includes(q) ||
        (item.pyqExam?.toLowerCase().includes(q) ?? false) ||
        (item.pyqYear ? String(item.pyqYear).includes(q) : false)
      )
    })
  }, [orgScopedQuestions, search, typeFilter, diffFilter, subjectFilter, pyqFilter])

  const stats = useMemo(() => {
    const easy = orgScopedQuestions.filter((q) => q.difficulty === 'easy').length
    const medium = orgScopedQuestions.filter((q) => q.difficulty === 'medium').length
    const hard = orgScopedQuestions.filter((q) => q.difficulty === 'hard').length
    const pyqCount = orgScopedQuestions.filter((q) => q.isPyq).length
    return { easy, medium, hard, pyqCount }
  }, [orgScopedQuestions])

  const hasActiveFilters =
    search.trim().length > 0 ||
    typeFilter !== 'all' ||
    diffFilter !== 'all' ||
    subjectFilter !== 'all' ||
    pyqFilter !== 'all' ||
    (isSuperAdmin && orgFilter !== 'all')

  function resetFilters() {
    setSearch('')
    setTypeFilter('all')
    setDiffFilter('all')
    setSubjectFilter('all')
    setPyqFilter('all')
    if (isSuperAdmin) {
      setOrgFilter('all')
    }
  }

  function upsertQuestionInState(record: QuestionRecord) {
    setQuestions((prev) => {
      const exists = prev.some((q) => q.id === record.id)
      if (exists) {
        return prev.map((q) => (q.id === record.id ? record : q))
      }
      setTotalCount((c) => c + 1)
      return [record, ...prev]
    })
    setPreviewQuestion((prev) => (prev && prev.id === record.id ? record : prev))
  }

  function handleExportPdf() {
    const selectedOrgLabel =
      !isSuperAdmin
        ? tenantOrgName
        : orgFilter === 'all'
          ? 'All Organizations'
          : organizationOptions.find((o) => o.id === orgFilter)?.name ?? orgFilter

    exportQuestionsToPdf(filtered.map(questionService.toBankQuestion), {
      title: 'Heftin Academy \u2014 Question Bank',
      organizationLabel: selectedOrgLabel,
    })
    setNotice(
      `Opened print-ready PDF view for ${filtered.length} question${filtered.length === 1 ? '' : 's'} (${selectedOrgLabel}).`,
    )
  }

  function openCreate() {
    setEditingId(null)
    setQuestionOrgId(isSuperAdmin && orgFilter !== 'all' ? orgFilter : tenantOrgId)
    setType('prelims_mcq')
    setSubject(modalSubjectChoices[0] ?? 'Indian Polity')
    setUseCustomSubject(false)
    setTopic('')
    setDifficulty('medium')
    setMarks('2')
    setPrompt('')
    setOptions(['', '', '', ''])
    setCorrectIndex(0)
    setModelAnswer('')
    setSelectedGroupId('')
    setFormError(null)
    setModalOpen(true)
  }

  function populateFormFromQuestion(item: QuestionRecord) {
    setEditingId(item.id)
    setQuestionOrgId(item.orgId || tenantOrgId)
    setType(item.type)
    setSubject(item.subject)
    setUseCustomSubject(Boolean(item.subject) && !modalSubjectChoices.includes(item.subject))
    setTopic(item.topic)
    setDifficulty(item.difficulty)
    setMarks(String(item.marks))
    setPrompt(item.prompt)
    setOptions(item.options.length >= 2 ? [...item.options] : ['', '', '', ''])
    setCorrectIndex(item.correctIndex)
    setModelAnswer(item.modelAnswer)
    setSelectedGroupId(item.groupId ?? '')
  }

  async function openPreview(item: QuestionRecord) {
    setPreviewQuestion(item)
    setLoadingDetail(true)
    try {
      const fresh = await questionService.getQuestion(item.id)
      upsertQuestionInState(fresh)
      setPreviewQuestion(fresh)
    } catch {
      // Keep list record if detail fetch fails
    } finally {
      setLoadingDetail(false)
    }
  }

  async function openEdit(item: QuestionRecord) {
    if (!canEdit) return
    populateFormFromQuestion(item)
    setFormError(null)
    setModalOpen(true)
    setLoadingDetail(true)
    try {
      const fresh = await questionService.getQuestion(item.id)
      populateFormFromQuestion(fresh)
      upsertQuestionInState(fresh)
    } catch {
      // Keep list values if detail fetch fails
    } finally {
      setLoadingDetail(false)
    }
  }

  async function handleClone(item: QuestionRecord) {
    if (!canAuthor) return
    setActionError(null)
    try {
      const created = await questionService.createQuestion(
        {
          ...(isSuperAdmin ? { organization_id: item.orgId } : {}),
          question_type: item.type,
          subject: item.subject,
          topic: `${item.topic} (Copy)`,
          difficulty: item.difficulty,
          marks: item.marks,
          prompt: item.prompt,
          options: item.type === 'prelims_mcq' ? item.options : undefined,
          correct_index: item.type === 'prelims_mcq' ? item.correctIndex : undefined,
          model_answer: item.modelAnswer || undefined,
          is_pyq: item.isPyq,
          pyq_year: item.pyqYear,
          pyq_exam: item.pyqExam,
          pyq_paper: item.pyqPaper,
        },
        { orgId: item.orgId, orgName: item.orgName },
      )
      upsertQuestionInState(created)
      setNotice('Question duplicated via API.')
    } catch (err) {
      setActionError(getErrorMessage(err, 'Failed to duplicate question.'))
    }
  }

  async function handleConfirmDelete() {
    if (!deletingQuestion || !canAuthor) return
    setDeleting(true)
    setActionError(null)
    try {
      await questionService.deleteQuestion(deletingQuestion.id)
      setQuestions((prev) => prev.filter((q) => q.id !== deletingQuestion.id))
      setTotalCount((c) => Math.max(0, c - 1))
      if (previewQuestion?.id === deletingQuestion.id) {
        setPreviewQuestion(null)
      }
      academyWorkspaceService.logActivity({
        actor: user?.full_name || 'User',
        actorId: user?.id,
        actorEmail: user?.email,
        orgId: deletingQuestion.orgId,
        role: user?.role?.display_name || (access.heftin_admin ? 'Super Admin' : 'Staff'),
        action: 'Deleted bank question',
        target: `${deletingQuestion.subject} \u2014 ${deletingQuestion.topic}`,
        category: 'exams',
      })
      setDeletingQuestion(null)
      setNotice('Question removed from Question Bank.')
    } catch (err) {
      setActionError(getErrorMessage(err, 'Failed to delete question.'))
      setDeletingQuestion(null)
    } finally {
      setDeleting(false)
    }
  }

  function handleRemoveOption(index: number) {
    if (options.length <= 2) return
    setOptions((prev) => prev.filter((_, i) => i !== index))
    setCorrectIndex((prev) => {
      if (prev === index) return 0
      if (prev > index) return prev - 1
      return prev
    })
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canAuthor || (editingId && !canEdit)) return
    setFormError(null)

    if (!subject.trim()) {
      setFormError('Subject is required.')
      return
    }
    if (!prompt.trim()) {
      setFormError('Question prompt is required.')
      return
    }

    const parsedMarks = Number(marks)
    if (!Number.isFinite(parsedMarks) || parsedMarks <= 0) {
      setFormError('Marks must be greater than 0.')
      return
    }

    let cleanedOptions: string[] = []
    let resolvedCorrectIndex = 0

    if (type === 'prelims_mcq') {
      cleanedOptions = options.map((opt) => opt.trim())
      const filledCount = cleanedOptions.filter((opt) => opt.length > 0).length
      if (filledCount < 2) {
        setFormError('Provide at least 2 non-empty options.')
        return
      }
      if (!cleanedOptions[correctIndex]) {
        setFormError('The selected correct answer option cannot be blank.')
        return
      }
      const keptEntries = cleanedOptions
        .map((text, idx) => ({ text, isCorrect: idx === correctIndex }))
        .filter((entry) => entry.text.length > 0)
      cleanedOptions = keptEntries.map((entry) => entry.text)
      resolvedCorrectIndex = Math.max(
        0,
        keptEntries.findIndex((entry) => entry.isCorrect),
      )
    }

    const resolvedOrgId = isSuperAdmin ? questionOrgId || tenantOrgId : tenantOrgId
    const resolvedOrgName =
      organizationOptions.find((o) => o.id === resolvedOrgId)?.name ?? tenantOrgName

    setSavingQuestion(true)
    try {
      const saved = editingId
        ? await questionService.updateQuestion(
            editingId,
            {
              ...(isSuperAdmin ? { organization_id: resolvedOrgId } : {}),
              question_type: type,
              subject: subject.trim(),
              topic: topic.trim() || 'General',
              difficulty,
              marks: parsedMarks,
              prompt: prompt.trim(),
              options: type === 'prelims_mcq' ? cleanedOptions : undefined,
              correct_index: type === 'prelims_mcq' ? resolvedCorrectIndex : undefined,
              model_answer: modelAnswer.trim() || undefined,
              group_id: selectedGroupId || null,
            },
            { orgId: resolvedOrgId, orgName: resolvedOrgName },
          )
        : await questionService.createQuestion(
            {
              ...(isSuperAdmin ? { organization_id: resolvedOrgId } : {}),
              question_type: type,
              subject: subject.trim(),
              topic: topic.trim() || 'General',
              difficulty,
              marks: parsedMarks,
              prompt: prompt.trim(),
              options: type === 'prelims_mcq' ? cleanedOptions : undefined,
              correct_index: type === 'prelims_mcq' ? resolvedCorrectIndex : undefined,
              model_answer: modelAnswer.trim() || undefined,
              group_id: selectedGroupId || null,
            },
            { orgId: resolvedOrgId, orgName: resolvedOrgName },
          )

      upsertQuestionInState(saved)
      academyWorkspaceService.logActivity({
        actor: user?.full_name || 'User',
        actorId: user?.id,
        actorEmail: user?.email,
        orgId: saved.orgId,
        role: user?.role?.display_name || (access.heftin_admin ? 'Super Admin' : 'Staff'),
        action: editingId ? 'Edited bank question' : 'Added bank question',
        target: `${saved.subject} \u2014 ${saved.topic} (${saved.orgName})`,
        category: 'exams',
      })
      setModalOpen(false)
      setNotice(editingId ? 'Question updated.' : 'Question created in Question Bank.')
    } catch (err) {
      setFormError(getErrorMessage(err, 'Failed to save question.'))
    } finally {
      setSavingQuestion(false)
    }
  }

  function openAnswerKeyDialog(item: QuestionRecord) {
    if (!canEdit) return
    setAnswerKeyTarget(item)
    setAnswerKeyIndex(item.correctIndex)
    setAnswerKeyText(item.modelAnswer)
    setAnswerKeyError(null)
  }

  async function handleSaveAnswerKey(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!answerKeyTarget || !canEdit) return
    setAnswerKeyError(null)

    if (
      answerKeyTarget.type === 'prelims_mcq' &&
      (answerKeyIndex < 0 || answerKeyIndex >= answerKeyTarget.options.length)
    ) {
      setAnswerKeyError('Select a valid correct option.')
      return
    }
    if (answerKeyTarget.type === 'mains_descriptive' && !answerKeyText.trim()) {
      setAnswerKeyError('Enter a model answer or evaluation rubric.')
      return
    }

    setSavingAnswerKey(true)
    try {
      const updated = await questionService.setAnswerKey(answerKeyTarget.id, {
        ...(answerKeyTarget.type === 'prelims_mcq'
          ? {
              correct_index: answerKeyIndex,
              correct_option: optionLetter(answerKeyIndex),
            }
          : {}),
        model_answer: answerKeyText.trim() || null,
        explanation: answerKeyText.trim() || null,
      })
      upsertQuestionInState(updated)
      setAnswerKeyTarget(null)
      setNotice('Answer key updated.')
    } catch (err) {
      setAnswerKeyError(getErrorMessage(err, 'Failed to update answer key.'))
    } finally {
      setSavingAnswerKey(false)
    }
  }

  function openPyqDialog(item: QuestionRecord) {
    if (!canEdit) return
    setPyqTarget(item)
    setPyqIsPyq(true)
    setPyqYear(item.pyqYear ? String(item.pyqYear) : String(new Date().getFullYear() - 1))
    setPyqExam(item.pyqExam || 'UPSC Prelims')
    setPyqPaper(item.pyqPaper || '')
    setPyqError(null)
  }

  async function handleSavePyq(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!pyqTarget || !canEdit) return
    setPyqError(null)

    let parsedYear: number | null = null
    if (pyqIsPyq) {
      const yr = Number(pyqYear)
      if (!Number.isInteger(yr) || yr < 1970 || yr > 2100) {
        setPyqError('Enter a valid 4-digit exam year (e.g. 2024).')
        return
      }
      parsedYear = yr
      if (!pyqExam.trim()) {
        setPyqError('Enter the exam name (e.g. UPSC Prelims).')
        return
      }
    }

    setSavingPyq(true)
    try {
      const updated = await questionService.markPyq(pyqTarget.id, {
        is_pyq: pyqIsPyq,
        pyq_year: pyqIsPyq ? parsedYear : null,
        pyq_exam: pyqIsPyq ? pyqExam.trim() : null,
        pyq_paper: pyqIsPyq ? (pyqPaper.trim() || null) : null,
      })
      upsertQuestionInState(updated)
      setPyqTarget(null)
      setNotice(pyqIsPyq ? 'Question marked as PYQ.' : 'PYQ tag removed.')
    } catch (err) {
      setPyqError(getErrorMessage(err, 'Failed to update PYQ status.'))
    } finally {
      setSavingPyq(false)
    }
  }

  function openCreateGroup() {
    setEditingGroupId(null)
    setGroupSubject(modalSubjectChoices[0] ?? 'General Studies')
    setGroupTitle('')
    setGroupPassage('')
    setGroupError(null)
    setGroupModalOpen(true)
  }

  async function openEditGroup(group: QuestionGroup) {
    setEditingGroupId(group.id)
    setGroupSubject(group.subject_name || group.subject_code)
    setGroupTitle(group.title)
    setGroupPassage(group.passage)
    setGroupError(null)
    setGroupModalOpen(true)
    try {
      const fresh = await questionService.getGroup(group.id)
      setGroupTitle(fresh.title)
      setGroupPassage(fresh.passage)
    } catch {
      // Keep list record if detail fetch fails
    }
  }

  async function handleSaveGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canEdit) return
    setGroupError(null)
    if (!groupTitle.trim() || !groupPassage.trim()) {
      setGroupError('Group title and passage text are required.')
      return
    }

    setSavingGroup(true)
    try {
      if (editingGroupId) {
        const updated = await questionService.updateGroup(editingGroupId, {
          title: groupTitle.trim(),
          passage: groupPassage.trim(),
        })
        setGroups((prev) => prev.map((g) => (g.id === updated.id ? updated : g)))
        setNotice(`Passage group "${updated.title}" updated.`)
      } else {
        const created = await questionService.createGroup({
          subject_code: toSubjectCode(groupSubject),
          title: groupTitle.trim(),
          passage: groupPassage.trim(),
        })
        setGroups((prev) => [created, ...prev])
        setNotice(`Passage group "${created.title}" created.`)
      }
      setGroupModalOpen(false)
    } catch (err) {
      setGroupError(getErrorMessage(err, 'Failed to save passage group.'))
    } finally {
      setSavingGroup(false)
    }
  }

  function openImportModal() {
    setImportSubject(modalSubjectChoices[0] ?? 'Indian Polity')
    setImportJson('')
    setImportResult(null)
    setImportError(null)
    setImportModalOpen(true)
  }

  function loadSampleImportJson() {
    const sample: QuestionImportItem[] = [
      {
        question_type: 'single_correct_mcq',
        stem: 'Which Article of the Indian Constitution deals with the Uniform Civil Code?',
        options: ['Article 40', 'Article 44', 'Article 48', 'Article 50'],
        answer_key: { correct_index: 1, explanation: 'Article 44 directs the State to secure a Uniform Civil Code.' },
        difficulty: 'easy',
        topic: 'Constitutional Framework',
        pyq_exam: 'UPSC Prelims',
        pyq_year: 2023,
      },
      {
        question_type: 'long_answer_essay',
        stem: 'Evaluate the role of Finance Commission grants in strengthening cooperative federalism in India.',
        rubric: 'Cover vertical/horizontal devolution, Article 280 mandate, and recent reforms.',
        difficulty: 'medium',
        topic: 'Federalism',
      },
    ]
    setImportJson(JSON.stringify(sample, null, 2))
    setImportError(null)
    setImportResult(null)
  }

  async function handleRunImport(dryRun: boolean) {
    setImportError(null)
    setImportResult(null)
    let parsed: unknown
    try {
      parsed = JSON.parse(importJson)
    } catch {
      setImportError('Enter a valid JSON array of questions (up to 500 items).')
      return
    }

    const rows = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray((parsed as { questions?: unknown }).questions)
        ? (parsed as { questions: unknown[] }).questions
        : null

    if (!rows || rows.length === 0) {
      setImportError('Provide at least 1 question object inside a JSON array.')
      return
    }
    if (rows.length > 500) {
      setImportError('Maximum 500 questions can be imported per batch.')
      return
    }

    setImporting(true)
    try {
      const result = await questionService.importQuestions(
        {
          subject_code: toSubjectCode(importSubject),
          dry_run: dryRun,
          questions: rows as QuestionImportItem[],
        },
        {
          orgId: tenantOrgId,
          orgName: tenantOrgName,
          subjectLabel: importSubject,
        },
      )
      setImportResult(result)
      if (!dryRun && result.created > 0) {
        setNotice(`Imported ${result.created} question${result.created === 1 ? '' : 's'} into ${importSubject}.`)
        await loadQuestions()
      }
    } catch (err) {
      setImportError(getErrorMessage(err, 'Bulk import request failed.'))
    } finally {
      setImporting(false)
    }
  }

  if (isSuperAdmin) {
    return (
      <AppLayout>
        <div className="mx-auto max-w-4xl py-8">
          <AsyncState
            state="forbidden"
            title="Organization access only"
            description="Question Bank access is scoped to individual organizations."
          />
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <WorkspaceHeader
          initials="QB"
          title="Question Bank"
          subtitle={
            isSuperAdmin
              ? 'Manage organization-wise Prelims MCQs, Mains prompts, answer keys, and PYQ tags.'
              : `Author, tag PYQs, and manage answer keys for ${tenantOrgName}.`
          }
          meta={[
            { label: 'Total questions', value: totalCount || orgScopedQuestions.length },
            {
              label: 'Prelims MCQs',
              value: orgScopedQuestions.filter((q) => q.type === 'prelims_mcq').length,
            },
            {
              label: 'Mains prompts',
              value: orgScopedQuestions.filter((q) => q.type === 'mains_descriptive').length,
            },
            { label: 'PYQ tagged', value: stats.pyqCount },
          ]}
          actions={
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleExportPdf}
                disabled={filtered.length === 0}
              >
                <FileDown size={14} className="mr-1.5" />
                Export PDF
              </Button>
              {canAuthor && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={openImportModal}
                  >
                    <Upload size={14} className="mr-1.5" />
                    Import Questions
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={openCreateGroup}
                  >
                    <Layers size={14} className="mr-1.5" />
                    New Group
                  </Button>
                  <Button type="button" size="sm" onClick={openCreate}>
                    <Plus size={14} className="mr-1.5" />
                    Add Question
                  </Button>
                </>
              )}
            </>
          }
        />

        {notice && (
          <Alert variant="success" onDismiss={() => setNotice(null)}>
            {notice}
          </Alert>
        )}
        {actionError && (
          <Alert variant="error" onDismiss={() => setActionError(null)}>
            {actionError}
          </Alert>
        )}

        {loadState === 'loading' && <AsyncState state="loading" />}
        {loadState === 'forbidden' && <AsyncState state="forbidden" />}
        {loadState === 'error' && (
          <AsyncState
            state="error"
            description={loadError ?? undefined}
            onRetry={() => void loadQuestions()}
          />
        )}

        {loadState === 'ready' && (
          <>
            <WorkspaceTabs
              tabs={[
                { id: 'questions', label: 'Questions', count: orgScopedQuestions.length },
                { id: 'groups', label: 'Passage Groups', count: groups.length },
              ]}
              active={activeTab}
              onChange={(id) => setActiveTab(id as 'questions' | 'groups')}
            />

            {activeTab === 'questions' && (
              <>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <MetricCard
                    label="Subjects Covered"
                    value={subjectOptions.length}
                    hint="Distinct curriculum areas"
                  />
                  <MetricCard
                    label="Easy / Medium / Hard"
                    value={`${stats.easy} / ${stats.medium} / ${stats.hard}`}
                    hint="Difficulty distribution"
                  />
                  <MetricCard
                    label="PYQ Questions"
                    value={stats.pyqCount}
                    hint="Previous year tagged"
                  />
                  <MetricCard
                    label="Visible Now"
                    value={filtered.length}
                    hint={hasActiveFilters ? 'Filtered view active' : 'Showing full question bank'}
                  />
                </div>

            <Card className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative w-full sm:max-w-xs">
                  <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search question, subject, topic, PYQ..."
                    aria-label="Search questions"
                    className="h-9 pl-8 text-xs"
                  />
                </div>

                {isSuperAdmin && (
                  <Select
                    aria-label="Filter by organization"
                    value={orgFilter}
                    onChange={(e) => {
                      setOrgFilter(e.target.value)
                      setSubjectFilter('all')
                    }}
                    className="h-9 w-52 text-xs"
                  >
                    <option value="all">All organizations</option>
                    {organizationOptions.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name}
                      </option>
                    ))}
                  </Select>
                )}

                <Select
                  aria-label="Filter by subject"
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  className="h-9 w-40 text-xs"
                >
                  <option value="all">All subjects</option>
                  {subjectOptions.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </Select>

                <Select
                  aria-label="Filter by type"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as 'all' | QuestionType)}
                  className="h-9 w-36 text-xs"
                >
                  <option value="all">All types</option>
                  <option value="prelims_mcq">Prelims MCQ</option>
                  <option value="mains_descriptive">Mains Descriptive</option>
                </Select>

                <Select
                  aria-label="Filter by difficulty"
                  value={diffFilter}
                  onChange={(e) => setDiffFilter(e.target.value as 'all' | QuestionDifficulty)}
                  className="h-9 w-32 text-xs"
                >
                  <option value="all">All difficulty</option>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </Select>

                <Select
                  aria-label="Filter by PYQ status"
                  value={pyqFilter}
                  onChange={(e) => setPyqFilter(e.target.value as 'all' | 'pyq' | 'non_pyq')}
                  className="h-9 w-32 text-xs"
                >
                  <option value="all">All PYQ</option>
                  <option value="pyq">PYQ only</option>
                  <option value="non_pyq">Non-PYQ</option>
                </Select>

                {hasActiveFilters && (
                  <Button type="button" variant="ghost" size="sm" onClick={resetFilters}>
                    <RotateCcw size={13} className="mr-1" />
                    Reset
                  </Button>
                )}
              </div>

              {filtered.length === 0 ? (
                <AsyncState
                  state="empty"
                  title="No questions match"
                  description="Add a question or clear your filters."
                  action={
                    hasActiveFilters ? (
                      <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
                        Clear filters
                      </Button>
                    ) : canAuthor ? (
                      <Button type="button" size="sm" onClick={openCreate}>
                        <Plus size={14} className="mr-1.5" />
                        Add Question
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Question</TableHead>
                      {isSuperAdmin && <TableHead>Organization</TableHead>}
                      <TableHead>Type</TableHead>
                      <TableHead>Difficulty</TableHead>
                      <TableHead>Marks</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="max-w-lg">
                          <p className="line-clamp-2 whitespace-pre-wrap text-sm font-medium text-foreground-strong">
                            {item.prompt}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                            <span>
                              {item.subject} {'\u00b7'} {item.topic}
                              {item.type === 'prelims_mcq' ? ` \u00b7 ${item.options.length} options` : ''}
                            </span>
                            {item.isPyq && (
                              <span className="inline-flex items-center gap-1 rounded bg-amber-500/10 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800">
                                <BookmarkCheck size={11} aria-hidden="true" />
                                {formatPyqBadge(item)}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        {isSuperAdmin && (
                          <TableCell className="text-xs text-muted">
                            <span className="inline-flex items-center gap-1 rounded border border-border bg-surface px-2 py-0.5 font-medium text-foreground">
                              <Building2 size={11} className="text-primary" />
                              {item.orgName}
                            </span>
                          </TableCell>
                        )}
                        <TableCell className="text-xs">
                          {item.type === 'prelims_mcq' ? 'Prelims MCQ' : 'Mains'}
                        </TableCell>
                        <TableCell>
                          <StatusPill
                            tone={
                              item.difficulty === 'easy'
                                ? 'active'
                                : item.difficulty === 'medium'
                                  ? 'warning'
                                  : 'neutral'
                            }
                          >
                            {item.difficulty}
                          </StatusPill>
                        </TableCell>
                        <TableCell className="tabular-nums text-xs">{item.marks}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              title="Preview question"
                              aria-label="Preview question"
                              onClick={() => void openPreview(item)}
                            >
                              <Eye size={14} />
                            </Button>
                            {canAuthor && (
                              <>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  disabled={!canEdit}
                                  title={
                                    canEdit
                                      ? 'Set answer key'
                                      : 'Editing is disabled for Super Admin'
                                  }
                                  aria-label="Set answer key"
                                  onClick={() => openAnswerKeyDialog(item)}
                                >
                                  <KeyRound size={14} />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  disabled={!canEdit}
                                  title={
                                    canEdit
                                      ? 'Mark PYQ'
                                      : 'Editing is disabled for Super Admin'
                                  }
                                  aria-label="Mark PYQ"
                                  onClick={() => openPyqDialog(item)}
                                >
                                  <BookmarkCheck
                                    size={14}
                                    className={item.isPyq ? 'text-amber-700' : undefined}
                                  />
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  disabled={!canEdit}
                                  title={
                                    canEdit
                                      ? 'Edit question'
                                      : 'Editing is disabled for Super Admin'
                                  }
                                  onClick={() => void openEdit(item)}
                                >
                                  Edit
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  title="Duplicate question"
                                  aria-label="Duplicate question"
                                  onClick={() => void handleClone(item)}
                                >
                                  <Copy size={14} />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  title="Delete question"
                                  aria-label="Delete question"
                                  onClick={() => setDeletingQuestion(item)}
                                >
                                  <Trash2 size={14} className="text-danger" />
                                </Button>
                              </>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Card>
              </>
            )}

            {activeTab === 'groups' && (
              <Card className="space-y-4">
                <SectionHeader
                  title="Passage & Question Groups"
                  description="Manage shared reading passages and linked comprehension contexts for your organization."
                  action={
                    canAuthor ? (
                      <Button type="button" size="sm" onClick={openCreateGroup}>
                        <Plus size={14} className="mr-1.5" />
                        Create Group
                      </Button>
                    ) : undefined
                  }
                />

                {groupsLoading ? (
                  <AsyncState state="loading" />
                ) : groups.length === 0 ? (
                  <AsyncState
                    state="empty"
                    title="No passage groups yet"
                    description="Create a passage group to link multiple questions to a shared case study or paragraph."
                    action={
                      canAuthor ? (
                        <Button type="button" size="sm" onClick={openCreateGroup}>
                          <Plus size={14} className="mr-1.5" />
                          Create Group
                        </Button>
                      ) : undefined
                    }
                  />
                ) : (
                  <div className="grid gap-3 md:grid-cols-2">
                    {groups.map((grp) => (
                      <div
                        key={grp.id}
                        className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-surface p-4"
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="text-sm font-semibold text-foreground-strong">
                                {grp.title}
                              </h3>
                              <span className="mt-1 inline-block rounded-full border border-border bg-card px-2 py-0.5 text-[11px] font-medium text-primary-dark">
                                {grp.subject_name || grp.subject_code}
                              </span>
                            </div>
                            {canEdit && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => void openEditGroup(grp)}
                              >
                                <Pencil size={12} className="mr-1" />
                                Edit
                              </Button>
                            )}
                          </div>
                          <p className="line-clamp-3 whitespace-pre-wrap text-xs leading-relaxed text-muted">
                            {grp.passage}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )}
          </>
        )}
      </div>

      <Dialog
        open={Boolean(previewQuestion)}
        onClose={() => setPreviewQuestion(null)}
        title="Question Preview"
        className="max-w-2xl"
      >
        {previewQuestion && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <StatusPill tone="active">
                {previewQuestion.type === 'prelims_mcq' ? 'Prelims MCQ' : 'Mains Descriptive'}
              </StatusPill>
              <StatusPill
                tone={
                  previewQuestion.difficulty === 'easy'
                    ? 'active'
                    : previewQuestion.difficulty === 'medium'
                      ? 'warning'
                      : 'neutral'
                }
              >
                {previewQuestion.difficulty}
              </StatusPill>
              <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 font-medium text-foreground">
                {previewQuestion.subject} {'\u00b7'} {previewQuestion.topic}
              </span>
              {previewQuestion.isPyq && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-0.5 font-semibold text-amber-800">
                  <BookmarkCheck size={12} aria-hidden="true" />
                  {formatPyqBadge(previewQuestion)}
                  {previewQuestion.pyqPaper ? ` (${previewQuestion.pyqPaper})` : ''}
                </span>
              )}
              {previewQuestion.orgName && (
                <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-muted">
                  {previewQuestion.orgName}
                </span>
              )}
              <span className="ml-auto font-mono text-muted">
                {previewQuestion.marks} marks
              </span>
            </div>

            {loadingDetail && (
              <p className="text-xs text-muted">Refreshing latest question record...</p>
            )}

            <div className="rounded-lg border border-border bg-surface p-4">
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground-strong">
                {previewQuestion.prompt}
              </p>
            </div>

            {previewQuestion.type === 'prelims_mcq' && previewQuestion.options.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Answer Options
                </p>
                {previewQuestion.options.map((opt, idx) => {
                  const isCorrect = idx === previewQuestion.correctIndex
                  return (
                    <div
                      key={idx}
                      className={`flex items-start gap-2.5 rounded-md border p-3 text-sm ${
                        isCorrect
                          ? 'border-primary bg-primary-soft/35 text-foreground-strong'
                          : 'border-border bg-card text-foreground'
                      }`}
                    >
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current text-[11px] font-bold">
                        {optionLetter(idx)}
                      </span>
                      <span className="flex-1 whitespace-pre-wrap">{opt}</span>
                      {isCorrect && (
                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary">
                          <CheckCircle2 size={14} />
                          Correct
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>
            )}

            {previewQuestion.modelAnswer && (
              <div className="rounded-lg border border-border bg-surface p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Explanation / Model Answer
                </p>
                <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-foreground">
                  {previewQuestion.modelAnswer}
                </p>
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setPreviewQuestion(null)}>
                Close
              </Button>
              {canAuthor && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!canEdit}
                    title={canEdit ? undefined : 'Editing is disabled for Super Admin'}
                    onClick={() => openAnswerKeyDialog(previewQuestion)}
                  >
                    <KeyRound size={13} className="mr-1.5" />
                    Answer key
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!canEdit}
                    title={canEdit ? undefined : 'Editing is disabled for Super Admin'}
                    onClick={() => openPyqDialog(previewQuestion)}
                  >
                    <BookmarkCheck size={13} className="mr-1.5" />
                    Mark PYQ
                  </Button>
                  <Button
                    type="button"
                    disabled={!canEdit}
                    title={canEdit ? undefined : 'Editing is disabled for Super Admin'}
                    onClick={() => {
                      const target = previewQuestion
                      setPreviewQuestion(null)
                      void openEdit(target)
                    }}
                  >
                    Edit question
                  </Button>
                </>
              )}
            </div>
          </div>
        )}
      </Dialog>

      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit question' : 'Add question'}
        className="max-w-3xl"
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          {formError && <Alert variant="error">{formError}</Alert>}

          {isSuperAdmin && (
            <FormField label="Organization *" htmlFor="qb-org">
              <Select
                id="qb-org"
                value={questionOrgId}
                onChange={(e) => setQuestionOrgId(e.target.value)}
                disabled={savingQuestion}
                required
              >
                {organizationOptions.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </Select>
            </FormField>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <FormField label="Type" htmlFor="qb-type">
              <Select
                id="qb-type"
                value={type}
                onChange={(e) => setType(e.target.value as QuestionType)}
                disabled={savingQuestion}
              >
                <option value="prelims_mcq">Prelims MCQ</option>
                <option value="mains_descriptive">Mains Descriptive</option>
              </Select>
            </FormField>
            <FormField label="Difficulty *" htmlFor="qb-diff">
              <Select
                id="qb-diff"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as QuestionDifficulty)}
                disabled={savingQuestion}
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </Select>
            </FormField>
            <FormField label="Marks *" htmlFor="qb-marks">
              <Input
                id="qb-marks"
                type="number"
                step="0.5"
                min={0.5}
                value={marks}
                onChange={(e) => setMarks(e.target.value)}
                disabled={savingQuestion}
                required
              />
            </FormField>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Subject *" htmlFor="qb-sub">
              <div className="space-y-2">
                <Select
                  id="qb-sub"
                  value={
                    useCustomSubject || (subject && !modalSubjectChoices.includes(subject))
                      ? '__custom__'
                      : subject
                  }
                  onChange={(e) => {
                    if (e.target.value === '__custom__') {
                      setUseCustomSubject(true)
                      setSubject('')
                    } else {
                      setUseCustomSubject(false)
                      setSubject(e.target.value)
                    }
                  }}
                  disabled={savingQuestion}
                  required
                >
                  <option value="">Select subject...</option>
                  {modalSubjectChoices.map((choice) => (
                    <option key={choice} value={choice}>
                      {choice}
                    </option>
                  ))}
                  <option value="__custom__">Other (enter custom subject)...</option>
                </Select>
                {(useCustomSubject || (subject && !modalSubjectChoices.includes(subject))) && (
                  <Input
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Enter custom subject name"
                    disabled={savingQuestion}
                    required
                  />
                )}
              </div>
            </FormField>
            <FormField
              label="Topic"
              htmlFor="qb-topic"
              hint={
                topicSuggestions.length > 0
                  ? `${topicSuggestions.length} syllabus / bank topics available`
                  : undefined
              }
            >
              <Input
                id="qb-topic"
                list="qb-topic-suggestions"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Federalism"
                disabled={savingQuestion}
              />
              <datalist id="qb-topic-suggestions">
                {topicSuggestions.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </FormField>
          </div>

          {groups.length > 0 && (
            <FormField label="Passage / Question Group (optional)" htmlFor="qb-group">
              <Select
                id="qb-group"
                value={selectedGroupId}
                onChange={(e) => setSelectedGroupId(e.target.value)}
                disabled={savingQuestion}
              >
                <option value="">Standalone question (no passage group)</option>
                {groups.map((grp) => (
                  <option key={grp.id} value={grp.id}>
                    {grp.title} ({grp.subject_name || grp.subject_code})
                  </option>
                ))}
              </Select>
            </FormField>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="qb-prompt" className="text-sm font-medium text-foreground">
                Question prompt *
              </label>
              <span className="text-[11px] tabular-nums text-muted">
                {prompt.length.toLocaleString()} chars {'\u00b7'} no limit
              </span>
            </div>
            <textarea
              id="qb-prompt"
              rows={5}
              value={prompt}
              onChange={(e) => {
                setFormError(null)
                setPrompt(e.target.value)
              }}
              placeholder="Write full multi-statement question text without length restrictions..."
              disabled={savingQuestion}
              className={TEXTAREA_CLASS}
              required
            />
          </div>

          {type === 'prelims_mcq' && (
            <div className="space-y-3 rounded-md border border-border bg-surface p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium text-foreground-strong">
                    Options (select the correct answer)
                  </p>
                  <p className="text-xs text-muted">
                    Unlimited characters per option {'\u00b7'} multi-line supported.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={savingQuestion}
                  onClick={() => setOptions((prev) => [...prev, ''])}
                >
                  <Plus size={13} className="mr-1" />
                  Add option
                </Button>
              </div>

              <div className="space-y-2.5">
                {options.map((opt, idx) => {
                  const isCorrect = correctIndex === idx
                  return (
                    <div
                      key={idx}
                      className={`rounded-md border p-2.5 transition-colors ${
                        isCorrect
                          ? 'border-primary bg-primary-soft/30'
                          : 'border-border bg-card'
                      }`}
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-foreground-strong">
                          <input
                            type="radio"
                            name="qb-correct"
                            checked={isCorrect}
                            disabled={savingQuestion}
                            onChange={() => {
                              setFormError(null)
                              setCorrectIndex(idx)
                            }}
                            className="accent-primary"
                          />
                          <span>
                            Option {optionLetter(idx)}
                            {isCorrect ? ' (Correct answer)' : ''}
                          </span>
                        </label>
                        <div className="flex items-center gap-3">
                          <span className="text-[11px] tabular-nums text-muted">
                            {opt.length.toLocaleString()} chars
                          </span>
                          {options.length > 2 && (
                            <button
                              type="button"
                              disabled={savingQuestion}
                              onClick={() => handleRemoveOption(idx)}
                              className="text-xs text-danger hover:underline"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                      <textarea
                        rows={2}
                        value={opt}
                        placeholder={`Enter full text for Option ${optionLetter(idx)}...`}
                        disabled={savingQuestion}
                        onChange={(e) => {
                          setFormError(null)
                          setOptions((prev) =>
                            prev.map((v, i) => (i === idx ? e.target.value : v)),
                          )
                        }}
                        className={TEXTAREA_CLASS}
                      />
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="qb-ans" className="text-sm font-medium text-foreground">
                Explanation / Model answer (optional)
              </label>
              <span className="text-[11px] tabular-nums text-muted">
                {modelAnswer.length.toLocaleString()} chars {'\u00b7'} no limit
              </span>
            </div>
            <textarea
              id="qb-ans"
              rows={4}
              value={modelAnswer}
              onChange={(e) => setModelAnswer(e.target.value)}
              placeholder="Write detailed solution, references, or rubric notes..."
              disabled={savingQuestion}
              className={TEXTAREA_CLASS}
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
              disabled={savingQuestion}
            >
              Cancel
            </Button>
            <Button type="submit" loading={savingQuestion}>
              {editingId ? 'Save changes' : 'Save question'}
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(answerKeyTarget)}
        onClose={() => setAnswerKeyTarget(null)}
        title="Set answer key"
        className="max-w-lg"
      >
        {answerKeyTarget && (
          <form onSubmit={(e) => void handleSaveAnswerKey(e)} className="space-y-4">
            {answerKeyError && <Alert variant="error">{answerKeyError}</Alert>}

            <p className="line-clamp-3 rounded-md border border-border bg-surface p-3 text-xs text-foreground">
              {answerKeyTarget.prompt}
            </p>

            {answerKeyTarget.type === 'prelims_mcq' && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-foreground-strong">
                  Select correct option *
                </p>
                {answerKeyTarget.options.map((opt, idx) => (
                  <label
                    key={idx}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-md border p-2.5 text-xs ${
                      answerKeyIndex === idx
                        ? 'border-primary bg-primary-soft/30 font-medium text-foreground-strong'
                        : 'border-border bg-card text-foreground'
                    }`}
                  >
                    <input
                      type="radio"
                      name="ak-correct"
                      checked={answerKeyIndex === idx}
                      disabled={savingAnswerKey}
                      onChange={() => setAnswerKeyIndex(idx)}
                      className="mt-0.5 accent-primary"
                    />
                    <span>
                      <strong>{optionLetter(idx)}.</strong> {opt}
                    </span>
                  </label>
                ))}
              </div>
            )}

            <FormField
              label={
                answerKeyTarget.type === 'prelims_mcq'
                  ? 'Explanation / solution notes'
                  : 'Model answer / rubric *'
              }
              htmlFor="ak-explanation"
            >
              <textarea
                id="ak-explanation"
                rows={4}
                value={answerKeyText}
                onChange={(e) => setAnswerKeyText(e.target.value)}
                placeholder="Enter official answer key explanation or evaluation points..."
                disabled={savingAnswerKey}
                className={TEXTAREA_CLASS}
              />
            </FormField>

            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setAnswerKeyTarget(null)}
                disabled={savingAnswerKey}
              >
                Cancel
              </Button>
              <Button type="submit" loading={savingAnswerKey}>
                Save answer key
              </Button>
            </div>
          </form>
        )}
      </Dialog>

      <Dialog
        open={Boolean(pyqTarget)}
        onClose={() => setPyqTarget(null)}
        title="Previous Year Question (PYQ)"
        className="max-w-md"
      >
        {pyqTarget && (
          <form onSubmit={(e) => void handleSavePyq(e)} className="space-y-4">
            {pyqError && <Alert variant="error">{pyqError}</Alert>}

            <label className="flex cursor-pointer items-center gap-2.5 rounded-md border border-border bg-surface px-3.5 py-2.5 text-sm font-medium text-foreground-strong">
              <input
                type="checkbox"
                checked={pyqIsPyq}
                disabled={savingPyq}
                onChange={(e) => setPyqIsPyq(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              <span>Mark as Previous Year Question (PYQ)</span>
            </label>

            {pyqIsPyq && (
              <div className="space-y-3">
                <FormField label="Exam name *" htmlFor="pyq-exam">
                  <Input
                    id="pyq-exam"
                    list="pyq-exam-list"
                    value={pyqExam}
                    onChange={(e) => setPyqExam(e.target.value)}
                    placeholder="e.g. UPSC Prelims"
                    disabled={savingPyq}
                    required
                  />
                  <datalist id="pyq-exam-list">
                    {PYQ_EXAM_PRESETS.map((preset) => (
                      <option key={preset} value={preset} />
                    ))}
                  </datalist>
                </FormField>

                <div className="grid gap-3 sm:grid-cols-2">
                  <FormField label="Year *" htmlFor="pyq-year">
                    <Input
                      id="pyq-year"
                      type="number"
                      min={1970}
                      max={2100}
                      value={pyqYear}
                      onChange={(e) => setPyqYear(e.target.value)}
                      disabled={savingPyq}
                      required
                    />
                  </FormField>
                  <FormField label="Paper / Shift (optional)" htmlFor="pyq-paper">
                    <Input
                      id="pyq-paper"
                      value={pyqPaper}
                      onChange={(e) => setPyqPaper(e.target.value)}
                      placeholder="e.g. GS Paper I"
                      disabled={savingPyq}
                    />
                  </FormField>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPyqTarget(null)}
                disabled={savingPyq}
              >
                Cancel
              </Button>
              <Button type="submit" loading={savingPyq}>
                Save PYQ status
              </Button>
            </div>
          </form>
        )}
      </Dialog>

      <Dialog
        open={groupModalOpen}
        onClose={() => {
          if (!savingGroup) setGroupModalOpen(false)
        }}
        title={editingGroupId ? 'Edit passage group' : 'Create passage group'}
        description="Link multiple questions to a shared reading passage or case study."
        className="max-w-2xl"
      >
        <form onSubmit={(e) => void handleSaveGroup(e)} className="space-y-4">
          {groupError && <Alert variant="error">{groupError}</Alert>}

          {!editingGroupId && (
            <FormField label="Subject *" htmlFor="grp-subject">
              <Select
                id="grp-subject"
                value={groupSubject}
                onChange={(e) => setGroupSubject(e.target.value)}
                disabled={savingGroup}
              >
                {modalSubjectChoices.map((choice) => (
                  <option key={choice} value={choice}>
                    {choice}
                  </option>
                ))}
              </Select>
            </FormField>
          )}

          <FormField label="Group title *" htmlFor="grp-title">
            <Input
              id="grp-title"
              value={groupTitle}
              onChange={(e) => setGroupTitle(e.target.value)}
              placeholder="e.g. Parliamentary Privileges & Judicial Review"
              disabled={savingGroup}
              required
            />
          </FormField>

          <FormField label="Shared passage / case study *" htmlFor="grp-passage">
            <textarea
              id="grp-passage"
              rows={6}
              value={groupPassage}
              onChange={(e) => setGroupPassage(e.target.value)}
              placeholder="Paste the shared reading passage, data table, or case scenario..."
              disabled={savingGroup}
              className={TEXTAREA_CLASS}
              required
            />
          </FormField>

          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setGroupModalOpen(false)}
              disabled={savingGroup}
            >
              Cancel
            </Button>
            <Button type="submit" loading={savingGroup}>
              {editingGroupId ? 'Save group' : 'Create group'}
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={importModalOpen}
        onClose={() => {
          if (!importing) setImportModalOpen(false)
        }}
        title="Bulk import questions"
        description="Validate up to 500 questions in one batch with Dry Run before saving to your organization bank."
        className="max-w-3xl"
      >
        <div className="space-y-4">
          {importError && <Alert variant="error">{importError}</Alert>}

          <div className="flex flex-wrap items-end justify-between gap-3">
            <FormField label="Target subject *" htmlFor="imp-subject" className="min-w-[220px] flex-1">
              <Select
                id="imp-subject"
                value={importSubject}
                onChange={(e) => setImportSubject(e.target.value)}
                disabled={importing}
              >
                {modalSubjectChoices.map((choice) => (
                  <option key={choice} value={choice}>
                    {choice}
                  </option>
                ))}
              </Select>
            </FormField>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={loadSampleImportJson}
              disabled={importing}
            >
              <FileSpreadsheet size={14} className="mr-1.5" />
              Load sample JSON
            </Button>
          </div>

          <FormField
            label="Questions JSON array *"
            htmlFor="imp-json"
            hint="Each item uses question_type, stem, optional options, answer_key, rubric, difficulty, topic, pyq_exam, pyq_year."
          >
            <textarea
              id="imp-json"
              rows={9}
              value={importJson}
              onChange={(e) => setImportJson(e.target.value)}
              placeholder='[{"question_type":"single_correct_mcq","stem":"...","options":["A","B","C","D"],"answer_key":{"correct_index":0},"difficulty":"medium","topic":"Polity"}]'
              disabled={importing}
              className={`${TEXTAREA_CLASS} font-mono text-xs`}
            />
          </FormField>

          {importResult && (
            <div className="space-y-2.5 rounded-lg border border-border bg-surface p-3.5 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <StatusPill tone={importResult.invalid === 0 ? 'active' : 'warning'}>
                  {importResult.dry_run ? 'Dry Run Preview' : 'Import Complete'}
                </StatusPill>
                <span>Total: <strong>{importResult.total}</strong></span>
                <span className="text-emerald-700">Valid: <strong>{importResult.valid}</strong></span>
                <span className={importResult.invalid > 0 ? 'text-danger' : 'text-muted'}>
                  Invalid: <strong>{importResult.invalid}</strong>
                </span>
                {!importResult.dry_run && (
                  <span className="text-primary-dark">Created: <strong>{importResult.created}</strong></span>
                )}
              </div>
              {importResult.errors.length > 0 && (
                <div className="max-h-36 space-y-1 overflow-y-auto rounded border border-danger/30 bg-card p-2.5">
                  {importResult.errors.map((err) => (
                    <p key={err.row} className="text-danger">
                      Row {err.row}:{' '}
                      {Object.entries(err.fields)
                        .map(([field, msg]) => `${field}: ${msg}`)
                        .join('; ')}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setImportModalOpen(false)}
              disabled={importing}
            >
              Close
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleRunImport(true)}
              loading={importing}
              disabled={!importJson.trim()}
            >
              Validate (Dry Run)
            </Button>
            <Button
              type="button"
              onClick={() => void handleRunImport(false)}
              loading={importing}
              disabled={!importJson.trim()}
            >
              <Upload size={14} className="mr-1.5" />
              Import questions
            </Button>
          </div>
        </div>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deletingQuestion)}
        onClose={() => !deleting && setDeletingQuestion(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Delete question?"
        message={
          deletingQuestion
            ? `Permanently remove "${deletingQuestion.subject} \u2014 ${deletingQuestion.topic}" from the question bank?`
            : ''
        }
        confirmText={deleting ? 'Deleting...' : 'Delete question'}
        confirmVariant="danger"
      />
    </AppLayout>
  )
}