import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  BookMarked,
  CheckCircle2,
  Eye,
  EyeOff,
  RefreshCw,
  RotateCcw,
  Search,
  XCircle,
} from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { AsyncState } from '@/components/ui/AsyncState'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import {
  MetricCard,
  SectionHeader,
  StatusPill,
} from '@/components/dashboard/DashboardPrimitives'
import { getApiState, type ApiStateKind } from '@/lib/api-state'
import { getErrorMessage } from '@/lib/axios'
import { learningService } from '@/services/learning.service'
import type { LearningPyqFacets } from '@/types/learning'
import type {
  QuestionDifficulty,
  QuestionRecord,
  QuestionType,
} from '@/types/question'

interface PyqExplorerProps {
  compact?: boolean
}

const PAGE_SIZE = 10

function optionLetter(index: number): string {
  return String.fromCharCode(65 + index)
}

export function PyqExplorer({ compact = false }: PyqExplorerProps) {
  const [items, setItems] = useState<QuestionRecord[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [facets, setFacets] = useState<LearningPyqFacets>({
    years: [],
    exams: [],
    subjects: [],
  })

  const [loadState, setLoadState] = useState<ApiStateKind | 'ready'>('loading')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [examFilter, setExamFilter] = useState<string>('all')
  const [yearFilter, setYearFilter] = useState<string>('all')
  const [subjectFilter, setSubjectFilter] = useState<string>('all')
  const [typeFilter, setTypeFilter] = useState<'all' | QuestionType>('all')
  const [diffFilter, setDiffFilter] = useState<'all' | QuestionDifficulty>('all')

  const [selectedOptions, setSelectedOptions] = useState<Record<string, number>>({})
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({})

  const queryParams = useMemo(
    () => ({
      page,
      page_size: PAGE_SIZE,
      search: search.trim() || undefined,
      pyq_exam: examFilter !== 'all' ? examFilter : undefined,
      pyq_year: yearFilter !== 'all' ? Number(yearFilter) : undefined,
      subject: subjectFilter !== 'all' ? subjectFilter : undefined,
      question_type: typeFilter !== 'all' ? typeFilter : undefined,
      difficulty: diffFilter !== 'all' ? diffFilter : undefined,
    }),
    [page, search, examFilter, yearFilter, subjectFilter, typeFilter, diffFilter],
  )

  const fetchPyqs = useCallback(async () => {
    setLoadState('loading')
    setLoadError(null)
    try {
      const res = await learningService.listPyqsPage(queryParams)
      setItems(res.items)
      setTotal(res.total)
      setFacets((prev) => ({
        years: res.facets.years.length > 0 ? res.facets.years : prev.years,
        exams: res.facets.exams.length > 0 ? res.facets.exams : prev.exams,
        subjects: res.facets.subjects.length > 0 ? res.facets.subjects : prev.subjects,
      }))
      setLoadState('ready')
    } catch (err) {
      const state = getApiState(err)
      setLoadState(state)
      if (state !== 'forbidden') {
        setLoadError(getErrorMessage(err, 'Unable to load previous year questions.'))
      }
    }
  }, [queryParams])

  useEffect(() => {
    void fetchPyqs()
  }, [fetchPyqs])

  async function handleRefresh() {
    if (loadState !== 'ready') {
      await fetchPyqs()
      return
    }
    setRefreshing(true)
    setNotice(null)
    setLoadError(null)
    try {
      const [res] = await Promise.all([
        learningService.listPyqsPage(queryParams),
        new Promise((resolve) => setTimeout(resolve, 200)),
      ])
      setItems(res.items)
      setTotal(res.total)
      setFacets((prev) => ({
        years: res.facets.years.length > 0 ? res.facets.years : prev.years,
        exams: res.facets.exams.length > 0 ? res.facets.exams : prev.exams,
        subjects: res.facets.subjects.length > 0 ? res.facets.subjects : prev.subjects,
      }))
      setNotice(
        `PYQ archive refreshed (${res.total} matching question${res.total === 1 ? '' : 's'}).`,
      )
    } catch (err) {
      setLoadError(getErrorMessage(err, 'Failed to refresh PYQs.'))
    } finally {
      setRefreshing(false)
    }
  }

  function resetFilters() {
    setSearch('')
    setExamFilter('all')
    setYearFilter('all')
    setSubjectFilter('all')
    setTypeFilter('all')
    setDiffFilter('all')
    setPage(1)
  }

  const hasActiveFilter =
    Boolean(search.trim()) ||
    examFilter !== 'all' ||
    yearFilter !== 'all' ||
    subjectFilter !== 'all' ||
    typeFilter !== 'all' ||
    diffFilter !== 'all'

  const practiceStats = useMemo(() => {
    let attempted = 0
    let correct = 0
    for (const item of items) {
      if (item.type !== 'prelims_mcq') continue
      const chosen = selectedOptions[item.id]
      if (chosen !== undefined && revealedIds[item.id]) {
        attempted += 1
        if (chosen === item.correctIndex) correct += 1
      }
    }
    return { attempted, correct }
  }, [items, selectedOptions, revealedIds])

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <div className="space-y-5">
      {!compact && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            label="Available PYQs"
            value={total}
            hint="Indexed previous year questions"
          />
          <MetricCard
            label="Exams Covered"
            value={facets.exams.length}
            hint={facets.exams.slice(0, 2).join(', ') || 'All tagged exams'}
          />
          <MetricCard
            label="Year Span"
            value={
              facets.years.length > 1
                ? `${facets.years[facets.years.length - 1]}\u2013${facets.years[0]}`
                : facets.years[0] ?? '\u2014'
            }
            hint={`${facets.years.length} exam year${facets.years.length === 1 ? '' : 's'}`}
          />
          <MetricCard
            label="Session Practice"
            value={
              practiceStats.attempted > 0
                ? `${practiceStats.correct}/${practiceStats.attempted}`
                : '\u2014'
            }
            hint={
              practiceStats.attempted > 0
                ? 'Checked MCQs on this page'
                : 'Select an option & check answer'
            }
          />
        </div>
      )}

      <Card className="space-y-5 p-6">
        <SectionHeader
          title="Previous Year Questions (PYQs)"
          description="Practice tagged past examination questions filtered by exam, year, subject, and difficulty."
          action={
            <div className="flex flex-wrap items-center gap-2">
              {hasActiveFilter && (
                <Button type="button" variant="ghost" size="sm" onClick={resetFilters}>
                  <RotateCcw size={13} className="mr-1.5" />
                  Reset
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleRefresh()}
                disabled={refreshing || loadState === 'loading'}
              >
                <RefreshCw
                  size={13}
                  className={`mr-1.5 ${refreshing || loadState === 'loading' ? 'animate-spin' : ''}`}
                />
                {refreshing ? 'Refreshing...' : 'Refresh'}
              </Button>
            </div>
          }
        />

        {notice && (
          <Alert variant="success" onDismiss={() => setNotice(null)}>
            {notice}
          </Alert>
        )}
        {loadError && (
          <Alert variant="error" onDismiss={() => setLoadError(null)}>
            {loadError}
          </Alert>
        )}

        <div className="grid gap-3 md:grid-cols-6">
          <div className="relative md:col-span-2">
            <Search
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder="Search PYQs by keyword, topic, exam..."
              aria-label="Search PYQs"
              className="h-9 pl-8 text-xs"
            />
          </div>

          <Select
            aria-label="Filter by exam"
            value={examFilter}
            onChange={(e) => {
              setExamFilter(e.target.value)
              setPage(1)
            }}
            className="h-9 text-xs"
          >
            <option value="all">All exams</option>
            {facets.exams.map((exam) => (
              <option key={exam} value={exam}>
                {exam}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter by year"
            value={yearFilter}
            onChange={(e) => {
              setYearFilter(e.target.value)
              setPage(1)
            }}
            className="h-9 text-xs"
          >
            <option value="all">All years</option>
            {facets.years.map((yr) => (
              <option key={yr} value={String(yr)}>
                {yr}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter by subject"
            value={subjectFilter}
            onChange={(e) => {
              setSubjectFilter(e.target.value)
              setPage(1)
            }}
            className="h-9 text-xs"
          >
            <option value="all">All subjects</option>
            {facets.subjects.map((subj) => (
              <option key={subj} value={subj}>
                {subj}
              </option>
            ))}
          </Select>

          <div className="grid grid-cols-2 gap-2">
            <Select
              aria-label="Filter by type"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as 'all' | QuestionType)
                setPage(1)
              }}
              className="h-9 text-xs"
            >
              <option value="all">All types</option>
              <option value="prelims_mcq">MCQ</option>
              <option value="mains_descriptive">Mains</option>
            </Select>

            <Select
              aria-label="Filter by difficulty"
              value={diffFilter}
              onChange={(e) => {
                setDiffFilter(e.target.value as 'all' | QuestionDifficulty)
                setPage(1)
              }}
              className="h-9 text-xs"
            >
              <option value="all">Any level</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </Select>
          </div>
        </div>

        {loadState === 'loading' ? (
          <AsyncState state="loading" title="Loading previous year questions..." />
        ) : loadState === 'forbidden' ? (
          <AsyncState
            state="forbidden"
            description="Your account does not currently have access to the learning PYQ archive."
          />
        ) : loadState !== 'ready' ? (
          <AsyncState
            state={loadState}
            description={loadError ?? 'Unable to fetch PYQs from the server.'}
            onRetry={() => void fetchPyqs()}
          />
        ) : items.length === 0 ? (
          <AsyncState
            state="empty"
            title="No PYQs match these filters"
            description="Try clearing a filter or ask faculty to tag questions as PYQs in the Question Bank."
          />
        ) : (
          <div className="space-y-4">
            {items.map((item, idx) => {
              const selected = selectedOptions[item.id]
              const isRevealed = Boolean(revealedIds[item.id])
              const serial = (page - 1) * PAGE_SIZE + idx + 1

              return (
                <div
                  key={item.id}
                  className="space-y-3 rounded-lg border border-border bg-surface p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="inline-flex items-center gap-1 rounded bg-primary-soft px-2 py-0.5 font-semibold text-primary-dark">
                        <BookMarked size={12} aria-hidden="true" />
                        #{serial}
                        {item.pyqExam ? ` \u00b7 ${item.pyqExam}` : ''}
                        {item.pyqYear ? ` ${item.pyqYear}` : ''}
                      </span>
                      {item.pyqPaper && (
                        <StatusPill tone="neutral">{item.pyqPaper}</StatusPill>
                      )}
                      <StatusPill tone="neutral">{item.subject}</StatusPill>
                      {item.topic && item.topic !== 'General' && (
                        <span className="text-muted">{item.topic}</span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-xs">
                      <StatusPill
                        tone={
                          item.difficulty === 'easy'
                            ? 'active'
                            : item.difficulty === 'hard'
                              ? 'warning'
                              : 'neutral'
                        }
                      >
                        {item.difficulty}
                      </StatusPill>
                      <span className="tabular-nums text-muted">
                        {item.marks} {item.marks === 1 ? 'mark' : 'marks'}
                      </span>
                    </div>
                  </div>

                  <p className="text-sm font-medium leading-relaxed text-foreground-strong">
                    {item.prompt}
                  </p>

                  {item.type === 'prelims_mcq' && item.options.length > 0 ? (
                    <div className="space-y-2">
                      <div className="grid gap-2 sm:grid-cols-2">
                        {item.options.map((opt, oIdx) => {
                          const isChosen = selected === oIdx
                          const isCorrectOption = oIdx === item.correctIndex

                          let styleClass =
                            'border-border bg-card text-foreground hover:border-primary/50'
                          if (isRevealed) {
                            if (isCorrectOption) {
                              styleClass =
                                'border-emerald-500 bg-emerald-50 text-emerald-950'
                            } else if (isChosen) {
                              styleClass =
                                'border-rose-400 bg-rose-50 text-rose-950'
                            }
                          } else if (isChosen) {
                            styleClass =
                              'border-primary bg-primary-soft/50 text-foreground-strong'
                          }

                          return (
                            <button
                              key={`${item.id}-opt-${oIdx}`}
                              type="button"
                              onClick={() =>
                                setSelectedOptions((prev) => ({
                                  ...prev,
                                  [item.id]: oIdx,
                                }))
                              }
                              className={`flex items-start gap-2.5 rounded-md border px-3 py-2 text-left text-xs transition-colors ${styleClass}`}
                            >
                              <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded bg-surface font-semibold text-foreground-strong">
                                {optionLetter(oIdx)}
                              </span>
                              <span className="flex-1 leading-relaxed">{opt}</span>
                              {isRevealed && isCorrectOption && (
                                <CheckCircle2
                                  size={14}
                                  className="mt-0.5 shrink-0 text-emerald-600"
                                />
                              )}
                              {isRevealed && isChosen && !isCorrectOption && (
                                <XCircle
                                  size={14}
                                  className="mt-0.5 shrink-0 text-rose-600"
                                />
                              )}
                            </button>
                          )
                        })}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant={isRevealed ? 'outline' : 'primary'}
                            onClick={() =>
                              setRevealedIds((prev) => ({
                                ...prev,
                                [item.id]: !prev[item.id],
                              }))
                            }
                          >
                            {isRevealed ? (
                              <>
                                <EyeOff size={13} className="mr-1.5" />
                                Hide answer
                              </>
                            ) : (
                              <>
                                <Eye size={13} className="mr-1.5" />
                                Check answer
                              </>
                            )}
                          </Button>
                          {selected !== undefined && (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setSelectedOptions((prev) => {
                                  const next = { ...prev }
                                  delete next[item.id]
                                  return next
                                })
                                setRevealedIds((prev) => {
                                  const next = { ...prev }
                                  delete next[item.id]
                                  return next
                                })
                              }}
                            >
                              Clear
                            </Button>
                          )}
                        </div>

                        {isRevealed && (
                          <span className="text-xs font-semibold text-primary-dark">
                            Answer key: Option {optionLetter(item.correctIndex)}
                          </span>
                        )}
                      </div>

                      {isRevealed && item.modelAnswer && (
                        <div className="rounded-md border border-border bg-card px-3.5 py-2.5 text-xs leading-relaxed text-foreground">
                          <span className="font-semibold text-foreground-strong">
                            Explanation:{' '}
                          </span>
                          {item.modelAnswer}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2 pt-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setRevealedIds((prev) => ({
                            ...prev,
                            [item.id]: !prev[item.id],
                          }))
                        }
                      >
                        {isRevealed ? (
                          <>
                            <EyeOff size={13} className="mr-1.5" />
                            Hide model approach
                          </>
                        ) : (
                          <>
                            <Eye size={13} className="mr-1.5" />
                            Show model approach
                          </>
                        )}
                      </Button>

                      {isRevealed && (
                        <div className="rounded-md border border-border bg-card px-3.5 py-2.5 text-xs leading-relaxed text-foreground">
                          <span className="font-semibold text-foreground-strong">
                            Model approach:{' '}
                          </span>
                          {item.modelAnswer || 'No model answer attached yet.'}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })}

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-border pt-4 text-xs">
                <span className="text-muted">
                  Page {page} of {totalPages} ({total} total)
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  )
}