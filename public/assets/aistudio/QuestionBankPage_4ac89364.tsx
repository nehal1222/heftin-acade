import { useMemo, useState, type FormEvent } from 'react'
import { Copy, Plus, Search, Trash2 } from 'lucide-react'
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
import { useAuth } from '@/contexts/useAuth'
import {
  academyWorkspaceService,
  type BankDifficulty,
  type BankQuestion,
  type BankQuestionType,
} from '@/services/academy-workspace.service'

const TEXTAREA_CLASS =
  'w-full resize-y rounded-md border border-border bg-surface-elevated px-3 py-2 text-sm text-foreground outline-none transition-colors focus:border-ring focus:ring-2 focus:ring-ring/20'

function optionLetter(index: number): string {
  return String.fromCharCode(65 + index)
}

export function QuestionBankPage() {
  const { user, access } = useAuth()
  const [questions, setQuestions] = useState<BankQuestion[]>(() =>
    academyWorkspaceService.listQuestions(),
  )
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<'all' | BankQuestionType>('all')
  const [diffFilter, setDiffFilter] = useState<'all' | BankDifficulty>('all')
  const [notice, setNotice] = useState<string | null>(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return questions.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false
      if (diffFilter !== 'all' && item.difficulty !== diffFilter) return false
      return (
        !q ||
        item.prompt.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        item.topic.toLowerCase().includes(q)
      )
    })
  }, [questions, search, typeFilter, diffFilter])

  function openCreate() {
    setEditingId(null)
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

    const saved: BankQuestion = {
      id: editingId ?? `qb-${Date.now()}`,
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
      role: user?.role?.display_name || (access.heftin_admin ? 'Super Admin' : 'Staff'),
      action: editingId ? 'Edited bank question' : 'Added bank question',
      target: `${saved.subject} — ${saved.topic}`,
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
          subtitle="Author unlimited-length Prelims MCQs and Mains descriptive prompts tagged by subject and difficulty."
          meta={[
            { label: 'Total questions', value: questions.length },
            { label: 'Prelims MCQs', value: questions.filter((q) => q.type === 'prelims_mcq').length },
            { label: 'Mains prompts', value: questions.filter((q) => q.type === 'mains_descriptive').length },
          ]}
          actions={
            <Button size="sm" onClick={openCreate}>
              <Plus size={14} className="mr-1.5" />
              Add Question
            </Button>
          }
        />

        {notice && <Alert variant="success">{notice}</Alert>}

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
          </div>

          {filtered.length === 0 ? (
            <AsyncState state="empty" title="No questions match" description="Add a question or clear your filters." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Question</TableHead>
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
                        <Button variant="outline" size="sm" onClick={() => openEdit(item)}>
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          title="Duplicate question"
                          aria-label="Duplicate question"
                          onClick={() => handleClone(item)}
                        >
                          <Copy size={14} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          title="Delete question"
                          aria-label="Delete question"
                          onClick={() => {
                            setQuestions(academyWorkspaceService.deleteQuestion(item.id))
                            setNotice('Question removed.')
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
          )}
        </Card>
      </div>

      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit question' : 'Add question'}
        className="max-w-3xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && <Alert variant="error">{formError}</Alert>}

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
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editingId ? 'Save changes' : 'Save question'}</Button>
          </div>
        </form>
      </Dialog>
    </AppLayout>
  )
}