import api from '@/lib/axios'
import { calculateMainsTotalMarks, evaluateMainsRubric } from '@/lib/mains-exam-utils'
import { getAccessToken } from '@/lib/storage'
import { developmentAuthService } from '@/services/development-auth.service'
import type {
  AnswerSheetFile,
  MainsExam,
  MainsSubmission,
} from '@/types/mains-exam'

const EXAMS_KEY = 'heftin_mains_exams_v1'
const SUBMISSIONS_KEY = 'heftin_mains_submissions_v1'

const SEED_MAINS_EXAMS: MainsExam[] = [
  {
    id: 'mains-gs2-polity-01',
    orgId: 'heftin-academy-test-org',
    orgName: 'Heftin Academy Test Organization',
    title: 'UPSC CSE Mains \u2014 GS Paper II Full Answer Writing Drill',
    paperCode: 'GS-II',
    subject: 'Governance, Constitution & Polity',
    durationMinutes: 90,
    totalMarks: 40,
    dueDate: '2026-12-30',
    instructions:
      'Write answers clearly on A4 ruled/UPSC-margin sheets, number every question, scan or photograph each page cleanly, and upload a single PDF or page images below.',
    status: 'published',
    createdAt: '2026-11-18T09:00:00Z',
    questions: [
      {
        id: 'mq-gs2-1',
        subject: 'Indian Polity',
        prompt:
          'Critically examine the role of Parliamentary Standing Committees in strengthening executive accountability in India. Suggest institutional reforms to improve their effectiveness.',
        maxMarks: 15,
        wordLimit: 250,
        modelPoints:
          'Mention bipartisan scrutiny, technical depth, low bill referral rate (~16-25%), lack of research staff, and 2nd ARC / Venkatachaliah recommendations.',
      },
      {
        id: 'mq-gs2-2',
        subject: 'Federalism',
        prompt:
          'Cooperative federalism and competitive federalism are two sides of the same coin in India\u2019s fiscal architecture. Discuss with reference to the Finance Commission and GST Council.',
        maxMarks: 15,
        wordLimit: 250,
        modelPoints:
          'Cover Art. 280 & Art. 279A, horizontal vs vertical devolution, cess/surcharge concerns, state innovation rankings, and consensus-building mechanisms.',
      },
      {
        id: 'mq-gs2-3',
        subject: 'Governance',
        prompt:
          'How can Digital Public Infrastructure (DPI) bridge last-mile service delivery gaps without excluding vulnerable citizens?',
        maxMarks: 10,
        wordLimit: 150,
        modelPoints:
          'Discuss JAM trinity, DigiLocker, ONDC, digital divide, assisted-mode fallback, and DPDP Act privacy safeguards.',
      },
    ],
  },
  {
    id: 'mains-gs4-ethics-02',
    orgId: 'org-vajra-ias',
    orgName: 'Vajra IAS Academy',
    title: 'UPSC CSE Mains \u2014 GS Paper IV Ethics & Case Study Evaluation',
    paperCode: 'GS-IV',
    subject: 'Ethics, Integrity & Aptitude',
    durationMinutes: 60,
    totalMarks: 30,
    dueDate: '2027-01-12',
    instructions:
      'Structure case study responses with stakeholders, ethical dilemmas, evaluated options, and a concrete short-term & long-term course of action.',
    status: 'published',
    createdAt: '2026-11-24T11:30:00Z',
    questions: [
      {
        id: 'mq-gs4-1',
        subject: 'Public Administration Ethics',
        prompt:
          'As a District Collector overseeing flood relief procurement, you discover a senior colleague has expedited a single-vendor contract at inflated rates to speed up delivery. Analyse the ethical dilemmas and outline your course of action.',
        maxMarks: 20,
        wordLimit: 250,
        modelPoints:
          'Balance urgency/compassion vs financial probity, GFR emergency procurement rules, transparent audit trail, protecting affected citizens first.',
      },
      {
        id: 'mq-gs4-2',
        subject: 'Moral Philosophy',
        prompt:
          'Distinguish between constitutional morality and public morality with two contemporary Indian administrative illustrations.',
        maxMarks: 10,
        wordLimit: 150,
        modelPoints:
          'Cite Dr. B.R. Ambedkar, Navtej Singh Johar / Sabarimala principles, impartiality, and rule of law.',
      },
    ],
  },
]

const SEED_SUBMISSIONS: MainsSubmission[] = [
  {
    id: 'msub-demo-1',
    orgId: 'heftin-academy-test-org',
    orgName: 'Heftin Academy Test Organization',
    examId: 'mains-gs2-polity-01',
    studentId: 'dev-student',
    studentName: 'Arjun Kumar',
    studentEmail: 'student@heftin.edu',
    submittedAt: '2026-12-08T14:22:00Z',
    files: [
      {
        id: 'file-demo-1',
        name: 'Arjun_Kumar_GS2_AnswerSheet.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 2_480_120,
        uploadedAt: '2026-12-08T14:22:00Z',
      },
    ],
    candidateNotes: 'Completed all three questions within 82 minutes. Focused on constitutional articles and committee data.',
    status: 'evaluated',
    questionScores: {
      'mq-gs2-1': 11.5,
      'mq-gs2-2': 10.5,
      'mq-gs2-3': 7.5,
    },
    totalScore: 29.5,
    evaluatorName: 'Dr. Raghavendra Kulkarni',
    evaluatorFeedback:
      'Strong constitutional grounding and crisp sub-headings. Add a brief flowchart on Finance Commission devolution in Q2 and tighten your conclusion in Q1 to stay strictly under 250 words.',
    evaluatedAt: '2026-12-09T10:15:00Z',
  },
  {
    id: 'msub-demo-2',
    orgId: 'org-vajra-ias',
    orgName: 'Vajra IAS Academy',
    examId: 'mains-gs4-ethics-02',
    studentId: 'dev-individual',
    studentName: 'Meera Nair',
    studentEmail: 'individual@heftin.edu',
    submittedAt: '2026-12-11T16:40:00Z',
    files: [
      {
        id: 'file-demo-2',
        name: 'Meera_GS4_CaseStudy_Page1.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 940_500,
        uploadedAt: '2026-12-11T16:40:00Z',
      },
      {
        id: 'file-demo-3',
        name: 'Meera_GS4_CaseStudy_Page2.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 892_300,
        uploadedAt: '2026-12-11T16:40:00Z',
      },
    ],
    candidateNotes: 'Included stakeholder matrix and short-term/long-term action steps.',
    status: 'submitted',
  },
]

function readJson<T>(key: string, fallback: T): T {
  if (typeof localStorage === 'undefined') return fallback
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function writeJson<T>(key: string, value: T) {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore localStorage quota limits when large previews are present.
  }
}

function readLocalExams(): MainsExam[] {
  const stored = readJson<MainsExam[] | null>(EXAMS_KEY, null)
  if (!stored || !Array.isArray(stored) || stored.length === 0) {
    writeJson(EXAMS_KEY, SEED_MAINS_EXAMS)
    return SEED_MAINS_EXAMS
  }
  const defaultsById = new Map(SEED_MAINS_EXAMS.map((e) => [e.id, e]))
  return stored.map((exam) => {
    const def = defaultsById.get(exam.id)
    return {
      ...exam,
      orgId: exam.orgId || def?.orgId || 'heftin-academy-test-org',
      orgName: exam.orgName || def?.orgName || 'Heftin Academy Test Organization',
    }
  })
}

function readLocalSubmissions(): MainsSubmission[] {
  const stored = readJson<MainsSubmission[] | null>(SUBMISSIONS_KEY, null)
  if (!stored || !Array.isArray(stored)) {
    writeJson(SUBMISSIONS_KEY, SEED_SUBMISSIONS)
    return SEED_SUBMISSIONS
  }
  const defaultsById = new Map(SEED_SUBMISSIONS.map((s) => [s.id, s]))
  return stored.map((sub) => {
    const def = defaultsById.get(sub.id)
    return {
      ...sub,
      orgId: sub.orgId || def?.orgId || 'heftin-academy-test-org',
      orgName: sub.orgName || def?.orgName || 'Heftin Academy Test Organization',
    }
  })
}

function fileToPreviewUrl(file: File): Promise<string | undefined> {
  return new Promise((resolve) => {
    if (file.type.startsWith('image/') && file.size <= 750 * 1024) {
      const reader = new FileReader()
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : undefined)
      reader.onerror = () => resolve(undefined)
      reader.readAsDataURL(file)
      return
    }
    try {
      resolve(URL.createObjectURL(file))
    } catch {
      resolve(undefined)
    }
  })
}

export const mainsExamService = {
  async listExams(orgId?: string): Promise<MainsExam[]> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const all = readLocalExams()
      if (!orgId || orgId === 'all') return all
      return all.filter((exam) => (exam.orgId || 'heftin-academy-test-org') === orgId)
    }
    const { data } = await api.get<{ data?: MainsExam[]; items?: MainsExam[] } | MainsExam[]>(
      '/mains-exams/',
      orgId && orgId !== 'all' ? { params: { organization_id: orgId } } : undefined,
    )
    if (Array.isArray(data)) return data
    return data.data ?? data.items ?? []
  },

  async saveExam(exam: Omit<MainsExam, 'totalMarks' | 'createdAt'> & { createdAt?: string }): Promise<MainsExam> {
    const normalized: MainsExam = {
      ...exam,
      orgId: exam.orgId || 'heftin-academy-test-org',
      orgName: exam.orgName || 'Heftin Academy Test Organization',
      totalMarks: calculateMainsTotalMarks(exam.questions),
      createdAt: exam.createdAt ?? new Date().toISOString(),
    }

    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const existing = readLocalExams()
      const exists = existing.some((item) => item.id === normalized.id)
      const next = exists
        ? existing.map((item) => (item.id === normalized.id ? normalized : item))
        : [normalized, ...existing]
      writeJson(EXAMS_KEY, next)
      return normalized
    }

    const { data } = await api.post<{ data?: MainsExam } & Partial<MainsExam>>(
      '/mains-exams/',
      normalized,
    )
    return (data.data ?? data) as MainsExam
  },

  async deleteExam(examId: string): Promise<void> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const next = readLocalExams().filter((item) => item.id !== examId)
      writeJson(EXAMS_KEY, next)
      return
    }
    await api.delete(`/mains-exams/${examId}`)
  },

  async listSubmissions(examId?: string, orgId?: string): Promise<MainsSubmission[]> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      let all = readLocalSubmissions()
      if (orgId && orgId !== 'all') {
        all = all.filter((sub) => (sub.orgId || 'heftin-academy-test-org') === orgId)
      }
      return examId ? all.filter((sub) => sub.examId === examId) : all
    }
    const url = examId ? `/mains-exams/${examId}/submissions` : '/mains-exams/submissions'
    const { data } = await api.get<{ data?: MainsSubmission[]; items?: MainsSubmission[] } | MainsSubmission[]>(
      url,
      orgId && orgId !== 'all' ? { params: { organization_id: orgId } } : undefined,
    )
    if (Array.isArray(data)) return data
    return data.data ?? data.items ?? []
  },

  async submitAnswerSheets(params: {
    examId: string
    orgId?: string
    orgName?: string
    studentId: string
    studentName: string
    studentEmail: string
    files: File[]
    candidateNotes: string
    onUploadProgress?: (percent: number) => void
  }): Promise<MainsSubmission> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      params.onUploadProgress?.(30)
      const uploadedFiles: AnswerSheetFile[] = []
      for (const file of params.files) {
        const previewUrl = await fileToPreviewUrl(file)
        uploadedFiles.push({
          id: `af-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          uploadedAt: new Date().toISOString(),
          previewUrl,
        })
      }
      params.onUploadProgress?.(100)

      const submission: MainsSubmission = {
        id: `msub-${Date.now()}`,
        orgId: params.orgId || 'heftin-academy-test-org',
        orgName: params.orgName || 'Heftin Academy Test Organization',
        examId: params.examId,
        studentId: params.studentId,
        studentName: params.studentName,
        studentEmail: params.studentEmail,
        submittedAt: new Date().toISOString(),
        files: uploadedFiles,
        candidateNotes: params.candidateNotes.trim(),
        status: 'submitted',
      }

      const existing = readLocalSubmissions().filter(
        (item) => !(item.examId === params.examId && item.studentId === params.studentId),
      )
      writeJson(SUBMISSIONS_KEY, [submission, ...existing])
      return submission
    }

    const formData = new FormData()
    for (const file of params.files) {
      formData.append('files', file)
    }
    formData.append('candidate_notes', params.candidateNotes.trim())

    const { data } = await api.post<{ data?: MainsSubmission } & Partial<MainsSubmission>>(
      `/mains-exams/${params.examId}/submissions`,
      formData,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (event) => {
          if (event.total) {
            params.onUploadProgress?.(Math.round((event.loaded / event.total) * 100))
          }
        },
      },
    )
    return (data.data ?? data) as MainsSubmission
  },

  async evaluateSubmission(params: {
    exam: MainsExam
    submissionId: string
    questionScores: Record<string, number>
    evaluatorName: string
    evaluatorFeedback: string
  }): Promise<MainsSubmission> {
    const rubric = evaluateMainsRubric(params.exam.questions, params.questionScores)
    if (Object.keys(rubric.errors).length > 0) {
      throw new Error(Object.values(rubric.errors)[0])
    }

    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const existing = readLocalSubmissions()
      const idx = existing.findIndex((item) => item.id === params.submissionId)
      if (idx === -1) throw new Error('Submission not found.')
      const updated: MainsSubmission = {
        ...existing[idx],
        status: 'evaluated',
        questionScores: { ...params.questionScores },
        totalScore: rubric.total,
        evaluatorName: params.evaluatorName,
        evaluatorFeedback: params.evaluatorFeedback.trim(),
        evaluatedAt: new Date().toISOString(),
      }
      existing[idx] = updated
      writeJson(SUBMISSIONS_KEY, existing)
      return updated
    }

    const { data } = await api.patch<{ data?: MainsSubmission } & Partial<MainsSubmission>>(
      `/mains-exams/${params.exam.id}/submissions/${params.submissionId}/evaluate`,
      {
        question_scores: params.questionScores,
        total_score: rubric.total,
        evaluator_feedback: params.evaluatorFeedback.trim(),
      },
    )
    return (data.data ?? data) as MainsSubmission
  },
}