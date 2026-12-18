export const EXAM_SUBJECT_OPTIONS: readonly string[] = [
  'General Studies I',
  'General Studies II',
  'General Studies III',
  'General Studies IV',
  'Governance & Polity',
  'Governance & Ethics',
  'Indian Polity',
  'Modern History',
  'Geography',
  'Indian Economy',
  'Environment & Ecology',
  'Science & Technology',
  'Current Affairs',
  'CSAT / Aptitude',
  'Essay Writing',
  'Physics',
  'Chemistry',
  'Mathematics',
  'Biology',
]

export const EXAM_DURATION_OPTIONS: readonly number[] = [15, 20, 30, 45, 60, 90, 120, 180]

export const EXAM_MARKS_OPTIONS: readonly number[] = [1, 1.5, 2, 2.5, 3, 4, 5]

export const EXAM_PENALTY_OPTIONS: readonly number[] = [0, 0.25, 0.33, 0.5, 0.66, 0.83, 1]

export const MAINS_PAPER_CODE_OPTIONS: readonly string[] = [
  'GS-I',
  'GS-II',
  'GS-III',
  'GS-IV',
  'ESSAY',
  'OPT-I',
  'OPT-II',
]

export interface PrelimsPreset {
  id: string
  label: string
  title: string
  subject: string
  duration: string
  marks: string
  negative: string
}

export const PRELIMS_EXAM_PRESETS: readonly PrelimsPreset[] = [
  {
    id: 'upsc-gs-full',
    label: 'UPSC GS Paper I \u2014 Full Length',
    title: 'UPSC GS Paper I \u2014 Full Length Mock',
    subject: 'General Studies I',
    duration: '120',
    marks: '2',
    negative: '0.66',
  },
  {
    id: 'upsc-gs-mini',
    label: 'UPSC GS \u2014 15 Min Quick Mock',
    title: 'UPSC GS \u2014 Quick Practice Mock',
    subject: 'General Studies I',
    duration: '15',
    marks: '2',
    negative: '0.66',
  },
  {
    id: 'csat-practice',
    label: 'UPSC CSAT Paper II \u2014 Practice',
    title: 'UPSC CSAT Paper II \u2014 Aptitude Mock',
    subject: 'CSAT / Aptitude',
    duration: '120',
    marks: '2.5',
    negative: '0.83',
  },
  {
    id: 'sectional-polity',
    label: 'Sectional Test \u2014 Indian Polity',
    title: 'Sectional Test \u2014 Indian Polity',
    subject: 'Indian Polity',
    duration: '30',
    marks: '2',
    negative: '0.66',
  },
  {
    id: 'sectional-economy',
    label: 'Sectional Test \u2014 Indian Economy',
    title: 'Sectional Test \u2014 Indian Economy',
    subject: 'Indian Economy',
    duration: '30',
    marks: '2',
    negative: '0.66',
  },
]