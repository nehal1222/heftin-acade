import { useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { FileUp, ListChecks, Plus, Search, Trash2 } from 'lucide-react'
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
import { useAuth } from '@/contexts/useAuth'
import { ROUTES } from '@/lib/constants'
import { validatePrelimsExamInput } from '@/lib/dashboard-view'
import { RIGHTS } from '@/lib/rights'
import { academyWorkspaceService } from '@/services/academy-workspace.service'
import { dashboardService } from '@/services/dashboard.service'
import type { PrelimsExam, PrelimsQuestion } from '@/types/dashboard'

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
  const canManage =
    !access.student &&
    (access.heftin_admin || access.org_admin || hasRight(RIGHTS.TESTS_PUBLISH))

  const [examTab, setExamTab] = useState<'prelims' | 'mains'>(() =>
    searchParams.get('tab') === 'mains' ? 'mains' : 'prelims',
  )
  const [mainsCreateTrigger, setMainsCreateTrigger] = useState(0)

  const [exams, setExams] = useState<PrelimsExam[]>(() => dashboardService.getPrelimsExams())
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'available' | 'upcoming' | 'completed'>('all')
  const [notice, setNotice] = useState<string | null>(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState('General Studies I')
  const [duration, setDuration] = useState('30')
  const [marks, setMarks] = useState('2')
  const [negative, setNegative] = useState('0.66')
  const [status, setStatus] = useState<'available' | 'upcoming'>('available')
  const [questions, setQuestions] = useState<PrelimsQuestion[]>([])
  const [bankSelectId, setBankSelectId] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})

  const bankMcqs = useMemo(
    () => academyWorkspaceService.listQuestions().filter((q) => q.type === 'prelims_mcq'),
    [],
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return exams.filter((exam) => {
      const matchesStatus = statusFilter === 'all' || exam.status === statusFilter
      const matchesSearch =
        !q ||
        exam.title.toLowerCase().includes(q) ||
        exam.subject.toLowerCase().includes(q)
      return matchesStatus && matchesSearch
    })
  }, [exams, search, statusFilter])

  function switchTab(next: 'prelims' | 'mains') {
    setExamTab(next)
    setSearchParams(next === 'mains' ? { tab: 'mains' } : {}, { replace: true })
  }

  function openCreate() {
    setEditingId(null)
    setTitle('')
    setSubject('General Studies I')
    setDuration('30')
    setMarks('2')
    setNegative('0.66')
    setStatus('available')
    setQuestions([newQuestion('General Studies I')])
    setBankSelectId('')
    setErrors({})
    setModalOpen(true)
  }

  function openEdit(exam: PrelimsExam) {
    setEditingId(exam.id)
    setTitle(exam.title)
    setSubject(exam.subject)
    setDuration(String(exam.durationMinutes))
    setMarks(String(exam.marksPerQuestion))
    setNegative(String(exam.negativeMark))
    setStatus(exam.status === 'upcoming' ? 'upcoming' : 'available')
    setQuestions(exam.questions.length > 0 ? exam.questions : [newQuestion(exam.subject)])
    setBankSelectId('')
    setErrors({})
    setModalOpen(true)
  }

  function importFromBank() {
    if (!bankSelectId) return
    const item = bankMcqs.find((q) => q.id === bankSelectId)
    if (!item) return
    const imported: PrelimsQuestion = {
      id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      subject: item.subject,
      prompt: item.prompt,
      options: [...item.options],
      correctIndex: item.correctIndex,
      explanation: item.modelAnswer,
    }
    setQuestions((prev) => [...prev, imported])
    setBankSelectId('')
  }

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const input = {
      title,
      subject,
      durationMinutes: Number(duration),
      marksPerQuestion: Number(marks),
      negativeMark: Number(negative),
      scheduledFor: status === 'available' ? 'Open now' : 'Scheduled',
      status,
      questions,
    }
    const validation = validatePrelimsExamInput(input)
    if (Object.keys(validation).length > 0) {
      setErrors(validation)
      return
    }

    const saved: PrelimsExam = {
      id: editingId ?? `prelims-${Date.now()}`,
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
        options: q.options.map((o) => o.trim()),
        explanation: q.explanation.trim(),
      })),
    }

    setExams(dashboardService.savePrelimsExam(saved))
    academyWorkspaceService.logActivity({
      actor: user?.full_name || 'User',
      role: user?.role?.display_name || (access.heftin_admin ? 'Super Admin' : 'Staff'),
      action: editingId ? 'Updated exam' : 'Published exam',
      target: saved.title,
      category: 'exams',
    })
    setModalOpen(false)
    setNotice(`Exam "${saved.title}" saved.`)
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
            { label: 'Published', value: exams.filter((e) => e.status !== 'upcoming').length },
            { label: 'Scheduled', value: exams.filter((e) => e.status === 'upcoming').length },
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
            ) : (
              <Button size="sm" onClick={() => navigate(ROUTES.DASHBOARD)}>
                Open Test Runner
              </Button>
            )
          }
        />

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
          <MainsExamWorkspace canManage={canManage} createTrigger={mainsCreateTrigger} />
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
                {filtered.map((exam) => (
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
                      <StatusPill
                        tone={
                          exam.status === 'upcoming'
                            ? 'neutral'
                            : exam.status === 'completed'
                              ? 'active'
                              : 'warning'
                        }
                      >
                        {exam.status}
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
                              setExams(dashboardService.deletePrelimsExam(exam.id))
                              setNotice(`Deleted "${exam.title}".`)
                            }}
                          >
                            <Trash2 size={14} className="text-danger" />
                          </Button>
                        </div>
                      ) : (
                        <Button size="sm" onClick={() => navigate(ROUTES.DASHBOARD)}>
                          Attempt
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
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
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Title *" htmlFor="expg-title" error={errors.title}>
              <Input id="expg-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
            </FormField>
            <FormField label="Subject *" htmlFor="expg-subject" error={errors.subject}>
              <Input id="expg-subject" value={subject} onChange={(e) => setSubject(e.target.value)} required />
            </FormField>
          </div>
          <div className="grid gap-4 sm:grid-cols-4">
            <FormField label="Minutes *" htmlFor="expg-dur" error={errors.durationMinutes}>
              <Input id="expg-dur" type="number" min={1} value={duration} onChange={(e) => setDuration(e.target.value)} required />
            </FormField>
            <FormField label="+ Marks *" htmlFor="expg-pos" error={errors.marksPerQuestion}>
              <Input id="expg-pos" type="number" step="0.5" min={0.5} value={marks} onChange={(e) => setMarks(e.target.value)} required />
            </FormField>
            <FormField label="− Penalty" htmlFor="expg-neg" error={errors.negativeMark}>
              <Input id="expg-neg" type="number" step="0.01" min={0} value={negative} onChange={(e) => setNegative(e.target.value)} required />
            </FormField>
            <FormField label="Status" htmlFor="expg-status">
              <Select id="expg-status" value={status} onChange={(e) => setStatus(e.target.value as 'available' | 'upcoming')}>
                <option value="available">Published</option>
                <option value="upcoming">Scheduled</option>
              </Select>
            </FormField>
          </div>

          <div className="space-y-4 border-t border-border pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-semibold text-foreground-strong">
                Questions ({questions.length}) · unlimited length
              </span>
              <div className="flex flex-wrap items-center gap-2.5">
                {bankMcqs.length > 0 && (
                  <div className="flex items-center gap-2">
                    <Select
                      aria-label="Import question from bank"
                      value={bankSelectId}
                      onChange={(e) => setBankSelectId(e.target.value)}
                      className="h-8 w-52 text-xs"
                    >
                      <option value="">Import from Question Bank...</option>
                      {bankMcqs.map((q) => (
                        <option key={q.id} value={q.id}>
                          {q.subject}: {q.prompt.slice(0, 42)}
                        </option>
                      ))}
                    </Select>
                    <Button type="button" variant="outline" size="sm" disabled={!bankSelectId} onClick={importFromBank}>
                      Add
                    </Button>
                  </div>
                )}
                <Button variant="outline" size="sm" onClick={() => setQuestions((p) => [...p, newQuestion(subject)])}>
                  <Plus size={13} className="mr-1" />
                  New question
                </Button>
              </div>
            </div>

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