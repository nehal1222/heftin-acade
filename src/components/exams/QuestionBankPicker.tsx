import { useMemo, useState } from 'react'
import { Check, Database, Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import {
  academyWorkspaceService,
  type BankDifficulty,
  type BankQuestion,
  type BankQuestionType,
} from '@/services/academy-workspace.service'

type QuestionBankPickerProps = {
  questionType: BankQuestionType
  orgId: string
  isSuperAdmin?: boolean
  existingPrompts?: readonly string[]
  onAddQuestions: (questions: BankQuestion[]) => void
}

export function QuestionBankPicker({
  questionType,
  orgId,
  isSuperAdmin = false,
  existingPrompts = [],
  onAddQuestions,
}: QuestionBankPickerProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [subjectFilter, setSubjectFilter] = useState('all')
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | BankDifficulty>('all')
  const [includeAllOrgs, setIncludeAllOrgs] = useState(false)
  const [selectedIds, setSelectedIds] = useState<string[]>([])

  const orgScopedCount = useMemo(
    () =>
      academyWorkspaceService
        .listQuestions(orgId)
        .filter((q) => q.type === questionType).length,
    [orgId, questionType],
  )

  const pool = useMemo(() => {
    const scope = isSuperAdmin && includeAllOrgs ? 'all' : orgId
    return academyWorkspaceService
      .listQuestions(scope)
      .filter((q) => q.type === questionType)
  }, [isSuperAdmin, includeAllOrgs, orgId, questionType])

  const subjects = useMemo(
    () => Array.from(new Set(pool.map((q) => q.subject.trim()).filter(Boolean))),
    [pool],
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return pool.filter((item) => {
      if (subjectFilter !== 'all' && item.subject !== subjectFilter) return false
      if (difficultyFilter !== 'all' && item.difficulty !== difficultyFilter) return false
      if (!q) return true
      return (
        item.prompt.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        item.topic.toLowerCase().includes(q)
      )
    })
  }, [pool, search, subjectFilter, difficultyFilter])

  const existingPromptSet = useMemo(
    () => new Set(existingPrompts.map((p) => p.trim().toLowerCase()).filter(Boolean)),
    [existingPrompts],
  )

  function toggleSelection(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  function handleAddSelected() {
    if (selectedIds.length === 0) return
    const selectedSet = new Set(selectedIds)
    const picked = pool.filter((q) => selectedSet.has(q.id))
    if (picked.length > 0) {
      onAddQuestions(picked)
    }
    setSelectedIds([])
    setOpen(false)
  }

  function handleAddSingle(question: BankQuestion) {
    onAddQuestions([question])
  }

  return (
    <div className="space-y-3 rounded-lg border border-border bg-surface/70 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <Database size={14} className="shrink-0 text-primary" aria-hidden="true" />
          <span className="font-semibold text-foreground-strong">Question Bank</span>
          <span className="text-muted">
            ({orgScopedCount} {questionType === 'prelims_mcq' ? 'MCQ' : 'descriptive'} available)
          </span>
        </div>
        <Button
          type="button"
          variant={open ? 'secondary' : 'outline'}
          size="sm"
          onClick={() => setOpen((prev) => !prev)}
        >
          {open ? 'Hide Question Bank' : 'Select from Question Bank'}
        </Button>
      </div>

      {open && (
        <div className="space-y-3 border-t border-border pt-3">
          <div className="grid gap-2 sm:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search
                size={13}
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted"
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Question Bank by prompt, topic, subject..."
                aria-label="Search Question Bank"
                className="h-8 pl-8 text-xs"
              />
            </div>
            <Select
              aria-label="Filter Question Bank by subject"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="h-8 text-xs"
            >
              <option value="all">All subjects</option>
              {subjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Filter Question Bank by difficulty"
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value as 'all' | BankDifficulty)}
              className="h-8 text-xs"
            >
              <option value="all">All difficulty</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </Select>
          </div>

          {isSuperAdmin && (
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted">
              <input
                type="checkbox"
                checked={includeAllOrgs}
                onChange={(e) => {
                  setIncludeAllOrgs(e.target.checked)
                  setSelectedIds([])
                }}
                className="accent-primary"
              />
              <span>Include questions from all organisations</span>
            </label>
          )}

          {filtered.length === 0 ? (
            <div className="rounded-md border border-dashed border-border bg-card px-4 py-5 text-center text-xs text-muted">
              {pool.length === 0
                ? 'No matching Question Bank items exist for this organisation yet. Create questions in Question Bank or add custom questions below.'
                : 'No questions match your current Question Bank filters.'}
            </div>
          ) : (
            <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
              {filtered.map((item) => {
                const checked = selectedIds.includes(item.id)
                const alreadyAdded = existingPromptSet.has(item.prompt.trim().toLowerCase())
                return (
                  <div
                    key={item.id}
                    className={`flex items-start justify-between gap-3 rounded-md border p-2.5 text-xs transition-colors ${
                      checked
                        ? 'border-primary bg-primary-soft/35'
                        : 'border-border bg-card hover:border-primary/40'
                    }`}
                  >
                    <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSelection(item.id)}
                        className="mt-0.5 accent-primary"
                        aria-label={`Select question: ${item.prompt.slice(0, 40)}`}
                      />
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="font-semibold text-primary-dark">{item.subject}</span>
                          {item.topic && <span className="text-muted">{'\u00b7'} {item.topic}</span>}
                          <span className="rounded bg-surface px-1.5 py-0.5 capitalize text-muted">
                            {item.difficulty}
                          </span>
                          <span className="text-muted">{'\u00b7'} {item.marks} marks</span>
                          {item.isPyq && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 font-medium text-amber-800">
                              PYQ{item.pyqYear ? ` ${item.pyqYear}` : ''}
                            </span>
                          )}
                          {isSuperAdmin && includeAllOrgs && item.orgName && (
                            <span className="text-muted">{'\u00b7'} {item.orgName}</span>
                          )}
                          {alreadyAdded && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-emerald-100 px-1.5 py-0.5 font-medium text-emerald-800">
                              <Check size={10} />
                              In paper
                            </span>
                          )}
                        </div>
                        <p className="line-clamp-2 text-foreground-strong">{item.prompt}</p>
                      </div>
                    </label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 shrink-0 px-2.5 text-[11px]"
                      onClick={() => handleAddSingle(item)}
                    >
                      <Plus size={12} className="mr-1" />
                      Add
                    </Button>
                  </div>
                )
              })}
            </div>
          )}

          {filtered.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
              <div className="flex items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedIds(filtered.map((item) => item.id))}
                  className="font-medium text-primary hover:underline"
                >
                  Select all shown
                </button>
                {selectedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="text-muted hover:text-foreground"
                  >
                    Clear ({selectedIds.length})
                  </button>
                )}
              </div>
              <Button
                type="button"
                size="sm"
                disabled={selectedIds.length === 0}
                onClick={handleAddSelected}
              >
                Add selected ({selectedIds.length})
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
