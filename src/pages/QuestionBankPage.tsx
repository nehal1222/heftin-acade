import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Building2, CheckCircle2, Copy, Eye, FileDown, Plus, RotateCcw, Search, Trash2 } from 'lucide-react'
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
import { MetricCard, StatusPill, WorkspaceHeader } from '@/components/dashboard/DashboardPrimitives'
import { useAuth } from '@/contexts/useAuth'
import { exportQuestionsToPdf } from '@/lib/pdf-export'
import {
  academyWorkspaceService,
  type BankDifficulty,
  type BankQuestion,
  type BankQuestionType,
} from '@/services/academy-workspace.service'
import { organizationService } from '@/services/organization.service'
import type { OrganizationOut } from '@/types/organization'

const TEXTAREA_CLASS =
  'w-full resize-y rounded-md border border-border bg-surface-elevated px-3 py-2 text-sm text-foreground outline-none transition-colors focus:border-ring focus:ring-2 focus:ring-ring/20'

function optionLetter(index: number): string {
  return String.fromCharCode(65 + index)
}

export function QuestionBankPage() {
  const { user, access } = useAuth()
  const isSuperAdmin = access.heftin_admin
  const tenantOrgId = user?.organization?.id ?? 'heftin-academy-test-org'
  const tenantOrgName =
    user?.organization?.display_name || user?.organization?.name || 'Heftin Academy Test Organization'

  const [questions, setQuestions] = useState<BankQuestion[]>(() =>
    academyWorkspaceService.listQuestions(),
  )
  const [orgs, setOrgs] = useState<OrganizationOut[]>([])
  const [orgFilter, setOrgFilter] = useState<string>(() => (isSuperAdmin ? 'all' : tenantOrgId))
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<'all' | BankQuestionType>('all')
  const [diffFilter, setDiffFilter] = useState<'all' | BankDifficulty>('all')
  const [subjectFilter, setSubjectFilter] = useState<string>('all')
  const [notice, setNotice] = useState<string | null>(null)
  const [deletingQuestion, setDeletingQuestion] = useState<BankQuestion | null>(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [previewQuestion, setPreviewQuestion] = useState<BankQuestion | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [questionOrgId, setQuestionOrgId] = useState<string>(tenantOrgId)
  const [type, setType] = useState<BankQuestionType>('prelims_mcq')
  const [subject, setSubject] = useState('Indian Polity')
  const [topic, setTopic] = useState('')
  const [difficulty, setDifficulty] = useState<BankDifficulty>('medium')
  const [marks, setMarks] = useState('2')
  const [prompt, setPrompt] = useState('')
  const [options, setOptions] = useState<string[]>(['', '', '', ''])
  const [correctIndex, setCorrectIndex] = useState(0)
  const [modelAnswer, setModelAnswer] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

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

  const handleCloseModal = useCallback(() => {
    setModalOpen(false)
  }, [])

  const handleClosePreview = useCallback(() => {
    setPreviewQuestion(null)
  }, [])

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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return orgScopedQuestions.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false
      if (diffFilter !== 'all' && item.difficulty !== diffFilter) return false
      if (subjectFilter !== 'all' && item.subject !== subjectFilter) return false
      return (
        !q ||
        item.prompt.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        item.topic.toLowerCase().includes(q) ||
        item.orgName.toLowerCase().includes(q)
      )
    })
  }, [orgScopedQuestions, search, typeFilter, diffFilter, subjectFilter])

  const stats = useMemo(() => {
    const easy = orgScopedQuestions.filter((q) => q.difficulty === 'easy').length
    const medium = orgScopedQuestions.filter((q) => q.difficulty === 'medium').length
    const hard = orgScopedQuestions.filter((q) => q.difficulty === 'hard').length
    const totalMarks = orgScopedQuestions.reduce((sum, q) => sum + q.marks, 0)
    return { easy, medium, hard, totalMarks }
  }, [orgScopedQuestions])

  const hasActiveFilters =
    search.trim().length > 0 ||
    typeFilter !== 'all' ||
    diffFilter !== 'all' ||
    subjectFilter !== 'all' ||
    (isSuperAdmin && orgFilter !== 'all')

  function resetFilters() {
    setSearch('')
    setTypeFilter('all')
    setDiffFilter('all')
    setSubjectFilter('all')
    if (isSuperAdmin) {
      setOrgFilter('all')
    }
  }

  function handleExportPdf() {
    const selectedOrgLabel =
      !isSuperAdmin
        ? tenantOrgName
        : orgFilter === 'all'
          ? 'All Organizations'
          : organizationOptions.find((o) => o.id === orgFilter)?.name ?? orgFilter

    exportQuestionsToPdf(filtered, {
      title: 'Heftin Academy — Question Bank',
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
    setSubject('Indian Polity')
    setTopic('')
    setDifficulty('medium')
    setMarks('2')
    setPrompt('')
    setOptions(['', '', '', ''])
    setCorrectIndex(0)
    setModelAnswer('')
    setFormError(null)
    setModalOpen(true)
  }

  function openEdit(item: BankQuestion) {
    setEditingId(item.id)
    setQuestionOrgId(item.orgId || tenantOrgId)
    setType(item.type)
    setSubject(item.subject)
    setTopic(item.topic)
    setDifficulty(item.difficulty)
    setMarks(String(item.marks))
    setPrompt(item.prompt)
    setOptions(item.options.length >= 2 ? [...item.options] : ['', '', '', ''])
    setCorrectIndex(item.correctIndex)
    setModelAnswer(item.modelAnswer)
    setFormError(null)
    setModalOpen(true)
  }

  function handleClone(item: BankQuestion) {
    const cloned: BankQuestion = {
      ...item,
      id: `qb-${Date.now()}`,
      topic: `${item.topic} (Copy)`,
      updatedAt: 'Cloned today',
    }
    setQuestions(academyWorkspaceService.saveQuestion(cloned))
    setNotice('Question duplicated.')
  }

  function handleConfirmDelete() {
    if (!deletingQuestion) return
    setQuestions(academyWorkspaceService.deleteQuestion(deletingQuestion.id))
    academyWorkspaceService.logActivity({
      actor: user?.full_name || 'User',
      actorId: user?.id,
      actorEmail: user?.email,
      orgId: deletingQuestion.orgId,
      role: user?.role?.display_name || (access.heftin_admin ? 'Super Admin' : 'Staff'),
      action: 'Deleted bank question',
      target: `${deletingQuestion.subject} — ${deletingQuestion.topic}`,
      category: 'exams',
    })
    setDeletingQuestion(null)
    setNotice('Question removed from Question Bank.')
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

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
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
      // Keep only non-empty options and remap correctIndex cleanly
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

    const saved: BankQuestion = {
      id: editingId ?? `qb-${Date.now()}`,
      orgId: resolvedOrgId,
      orgName: resolvedOrgName,
      type,
      subject: subject.trim(),
      topic: topic.trim() || 'General',
      difficulty,
      prompt: prompt.trim(),
      options: cleanedOptions,
      correctIndex: resolvedCorrectIndex,
      modelAnswer: modelAnswer.trim(),
      marks: parsedMarks,
      updatedAt: 'Updated today',
    }

    setQuestions(academyWorkspaceService.saveQuestion(saved))
    academyWorkspaceService.logActivity({
      actor: user?.full_name || 'User',
      actorId: user?.id,
      actorEmail: user?.email,
      orgId: saved.orgId,
      role: user?.role?.display_name || (access.heftin_admin ? 'Super Admin' : 'Staff'),
      action: editingId ? 'Edited bank question' : 'Added bank question',
      target: `${saved.subject} — ${saved.topic} (${saved.orgName})`,
      category: 'exams',
    })
    setModalOpen(false)
    setNotice('Question saved to Question Bank.')
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <WorkspaceHeader
          initials="QB"
          title="Question Bank"
          subtitle={
            isSuperAdmin
              ? 'Manage organization-wise Prelims MCQs and Mains descriptive prompts, and export formatted PDF sheets.'
              : `Author and export PDF question sets for ${tenantOrgName}.`
          }
          meta={[
            { label: 'Total questions', value: orgScopedQuestions.length },
            {
              label: 'Prelims MCQs',
              value: orgScopedQuestions.filter((q) => q.type === 'prelims_mcq').length,
            },
            {
              label: 'Mains prompts',
              value: orgScopedQuestions.filter((q) => q.type === 'mains_descriptive').length,
            },
            { label: 'Subjects', value: subjectOptions.length },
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
              <Button type="button" size="sm" onClick={openCreate}>
                <Plus size={14} className="mr-1.5" />
                Add Question
              </Button>
            </>
          }
        />

        {notice && (
          <Alert variant="success" onDismiss={() => setNotice(null)}>
            {notice}
          </Alert>
        )}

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
            label="Combined Marks"
            value={stats.totalMarks}
            hint="Total bank weightage"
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
                placeholder="Search question, subject, topic..."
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
                className="h-9 w-56 text-xs"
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
              className="h-9 w-44 text-xs"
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
              onChange={(e) => setTypeFilter(e.target.value as 'all' | BankQuestionType)}
              className="h-9 w-40 text-xs"
            >
              <option value="all">All types</option>
              <option value="prelims_mcq">Prelims MCQ</option>
              <option value="mains_descriptive">Mains Descriptive</option>
            </Select>

            <Select
              aria-label="Filter by difficulty"
              value={diffFilter}
              onChange={(e) => setDiffFilter(e.target.value as 'all' | BankDifficulty)}
              className="h-9 w-36 text-xs"
            >
              <option value="all">All difficulty</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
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
                ) : (
                  <Button type="button" size="sm" onClick={openCreate}>
                    <Plus size={14} className="mr-1.5" />
                    Add Question
                  </Button>
                )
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
                      <p className="mt-0.5 text-xs text-muted">
                        {item.subject} · {item.topic}
                        {item.type === 'prelims_mcq' ? ` · ${item.options.length} options` : ''}
                      </p>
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
                          onClick={() => setPreviewQuestion(item)}
                        >
                          <Eye size={14} />
                        </Button>
                        <Button type="button" variant="outline" size="sm" onClick={() => openEdit(item)}>
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          title="Duplicate question"
                          aria-label="Duplicate question"
                          onClick={() => handleClone(item)}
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
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      </div>

      <Dialog
        open={Boolean(previewQuestion)}
        onClose={handleClosePreview}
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
                {previewQuestion.subject} · {previewQuestion.topic}
              </span>
              {previewQuestion.orgName && (
                <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-muted">
                  {previewQuestion.orgName}
                </span>
              )}
              <span className="ml-auto font-mono text-muted">
                {previewQuestion.marks} marks
              </span>
            </div>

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

            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={handleClosePreview}>
                Close
              </Button>
              <Button
                type="button"
                onClick={() => {
                  const target = previewQuestion
                  setPreviewQuestion(null)
                  openEdit(target)
                }}
              >
                Edit question
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      <Dialog
        open={modalOpen}
        onClose={handleCloseModal}
        title={editingId ? 'Edit question' : 'Add question'}
        className="max-w-3xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && <Alert variant="error">{formError}</Alert>}

          {isSuperAdmin && (
            <FormField label="Organization *" htmlFor="qb-org">
              <Select
                id="qb-org"
                value={questionOrgId}
                onChange={(e) => setQuestionOrgId(e.target.value)}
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
                onChange={(e) => setType(e.target.value as BankQuestionType)}
              >
                <option value="prelims_mcq">Prelims MCQ</option>
                <option value="mains_descriptive">Mains Descriptive</option>
              </Select>
            </FormField>
            <FormField label="Difficulty *" htmlFor="qb-diff">
              <Select
                id="qb-diff"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as BankDifficulty)}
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
                required
              />
            </FormField>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Subject *" htmlFor="qb-sub">
              <Input
                id="qb-sub"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Indian Polity"
                required
              />
            </FormField>
            <FormField label="Topic" htmlFor="qb-topic">
              <Input
                id="qb-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Federalism"
              />
            </FormField>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="qb-prompt" className="text-sm font-medium text-foreground">
                Question prompt *
              </label>
              <span className="text-[11px] tabular-nums text-muted">
                {prompt.length.toLocaleString()} chars · no limit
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
                    Unlimited characters per option · multi-line supported.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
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
                {modelAnswer.length.toLocaleString()} chars · no limit
              </span>
            </div>
            <textarea
              id="qb-ans"
              rows={4}
              value={modelAnswer}
              onChange={(e) => setModelAnswer(e.target.value)}
              placeholder="Write detailed solution, references, or rubric notes..."
              className={TEXTAREA_CLASS}
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="outline" onClick={handleCloseModal}>
              Cancel
            </Button>
            <Button type="submit">{editingId ? 'Save changes' : 'Save question'}</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deletingQuestion)}
        onClose={() => setDeletingQuestion(null)}
        onConfirm={handleConfirmDelete}
        title="Delete question?"
        message={
          deletingQuestion
            ? `Permanently remove "${deletingQuestion.subject} — ${deletingQuestion.topic}" from the question bank?`
            : ''
        }
        confirmText="Delete question"
        confirmVariant="danger"
      />
    </AppLayout>
  )
}