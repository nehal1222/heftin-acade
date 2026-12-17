import api from '@/lib/axios'
import { extractPagedItems, unwrapApiData } from '@/lib/api-response'
import { APP_ENV } from '@/lib/env'
import { getAccessToken } from '@/lib/storage'
import { dashboardService } from '@/services/dashboard.service'
import { developmentAuthService } from '@/services/development-auth.service'
import type { StudyMaterialItem } from '@/types/dashboard'

const sessionBlobUrls = new Map<string, string>()

function isDevSession(): boolean {
  return typeof window !== 'undefined' && developmentAuthService.shouldUseLocalStore(getAccessToken())
}

export function isPdfFile(file: File): boolean {
  return (
    file.type === 'application/pdf' ||
    file.name.trim().toLowerCase().endsWith('.pdf')
  )
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return 'PDF'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function escapePdfText(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
}

function wrapText(text: string, maxChars = 78): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    if (!current) {
      current = word
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`
    } else {
      lines.push(current)
      current = word
    }
  }
  if (current) lines.push(current)
  return lines
}

function buildFallbackPdfDataUrl(item: StudyMaterialItem): string {
  const lines: Array<{ text: string; size: number; gap: number }> = [
    { text: item.subject.toUpperCase(), size: 10, gap: 18 },
    { text: item.title, size: 16, gap: 24 },
    {
      text: `${item.pages} pages | ${item.updatedAt}${item.pdfFileName ? ` | ${item.pdfFileName}` : ''}`,
      size: 9,
      gap: 22,
    },
    ...wrapText(item.summary, 80).map((line) => ({ text: line, size: 11, gap: 15 })),
    { text: '', size: 11, gap: 10 },
  ]

  item.sections.forEach((section, index) => {
    const wrapped = wrapText(`${index + 1}. ${section}`, 78)
    wrapped.forEach((line, wIdx) => {
      lines.push({
        text: line,
        size: 10,
        gap: wIdx === wrapped.length - 1 ? 18 : 14,
      })
    })
  })

  let y = 760
  const commands: string[] = ['BT']
  for (const entry of lines) {
    if (y < 60) break
    if (entry.text) {
      commands.push(`/F1 ${entry.size} Tf`)
      commands.push(`1 0 0 1 54 ${y} Tm`)
      commands.push(`(${escapePdfText(entry.text)}) Tj`)
    }
    y -= entry.gap
  }
  commands.push('ET')
  const streamContent = `${commands.join('\n')}\n`

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}endstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ]

  let pdf = '%PDF-1.4\n'
  const offsets: number[] = [0]
  for (const obj of objects) {
    offsets.push(pdf.length)
    pdf += obj
  }
  const xrefOffset = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n`
  pdf += '0000000000 65535 f \n'
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`

  try {
    return `data:application/pdf;base64,${btoa(pdf)}`
  } catch {
    return ''
  }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(new Error('Unable to read the selected PDF file.'))
    reader.readAsDataURL(file)
  })
}

function normalizeMaterialRecord(raw: unknown): StudyMaterialItem | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const id = typeof r.id === 'string' ? r.id : typeof r.material_id === 'string' ? r.material_id : ''
  if (!id) return null

  const title =
    (typeof r.title === 'string' && r.title) ||
    (typeof r.name === 'string' && r.name) ||
    'Study Material'
  const subject = typeof r.subject === 'string' && r.subject.trim() ? r.subject : 'General Studies'
  const pages = typeof r.pages === 'number' && Number.isFinite(r.pages) ? r.pages : 1
  const summary = typeof r.summary === 'string' ? r.summary : ''
  const sections = Array.isArray(r.sections)
    ? r.sections.filter((s): s is string => typeof s === 'string')
    : []
  const pdfFileName =
    (typeof r.pdf_file_name === 'string' && r.pdf_file_name) ||
    (typeof r.pdfFileName === 'string' && r.pdfFileName) ||
    (typeof r.file_name === 'string' && r.file_name) ||
    `${title.replace(/[^a-zA-Z0-9]+/g, '_')}.pdf`
  const pdfSizeBytes =
    typeof r.pdf_size_bytes === 'number'
      ? r.pdf_size_bytes
      : typeof r.pdfSizeBytes === 'number'
        ? r.pdfSizeBytes
        : typeof r.file_size === 'number'
          ? r.file_size
          : undefined
  const pdfUrl =
    (typeof r.pdf_url === 'string' && r.pdf_url) ||
    (typeof r.pdfUrl === 'string' && r.pdfUrl) ||
    (typeof r.file_url === 'string' && r.file_url) ||
    (typeof r.download_url === 'string' && r.download_url) ||
    undefined

  return {
    id,
    title,
    subject,
    pages,
    updatedAt:
      (typeof r.updated_at === 'string' && r.updated_at) ||
      (typeof r.updatedAt === 'string' && r.updatedAt) ||
      'Updated',
    summary,
    sections,
    pdfFileName,
    pdfSizeBytes,
    pdfMimeType: 'application/pdf',
    pdfUrl,
  }
}

export interface SaveMaterialPayload {
  id?: string | null
  title: string
  subject: string
  pages: number
  summary: string
  sections: string[]
  file?: File | null
  existing?: StudyMaterialItem | null
  onUploadProgress?: (percent: number) => void
}

export const materialService = {
  async listMaterials(): Promise<StudyMaterialItem[]> {
    if (isDevSession()) {
      return dashboardService.getStudyMaterials().map((item) => ({
        ...item,
        pdfUrl: item.pdfUrl || sessionBlobUrls.get(item.id),
      }))
    }

    const { data } = await api.get<unknown>('/materials/')
    const paged = extractPagedItems<unknown>(data)
    if (paged.items.length > 0) {
      return paged.items
        .map(normalizeMaterialRecord)
        .filter((item): item is StudyMaterialItem => item !== null)
    }
    const unwrapped = unwrapApiData<unknown>(data)
    if (Array.isArray(unwrapped)) {
      return unwrapped
        .map(normalizeMaterialRecord)
        .filter((item): item is StudyMaterialItem => item !== null)
    }
    return []
  },

  async saveMaterial(payload: SaveMaterialPayload): Promise<{
    item: StudyMaterialItem
    items: StudyMaterialItem[]
  }> {
    if (payload.file) {
      if (!isPdfFile(payload.file)) {
        throw new Error('Only PDF (.pdf) files are allowed for study materials.')
      }
      const maxBytes = APP_ENV.maxUploadMb * 1024 * 1024
      if (payload.file.size > maxBytes) {
        throw new Error(`PDF file exceeds the ${APP_ENV.maxUploadMb} MB limit.`)
      }
    }

    if (isDevSession()) {
      const materialId = payload.id ?? `mat-${Date.now()}`
      let pdfUrl = payload.existing?.pdfUrl || sessionBlobUrls.get(materialId)
      let pdfFileName = payload.existing?.pdfFileName
      let pdfSizeBytes = payload.existing?.pdfSizeBytes

      if (payload.file) {
        payload.onUploadProgress?.(35)
        pdfFileName = payload.file.name
        pdfSizeBytes = payload.file.size
        const blobUrl = URL.createObjectURL(payload.file)
        sessionBlobUrls.set(materialId, blobUrl)
        if (payload.file.size <= 1_800_000) {
          pdfUrl = await readFileAsDataUrl(payload.file)
        } else {
          pdfUrl = blobUrl
        }
        payload.onUploadProgress?.(100)
      }

      const saved: StudyMaterialItem = {
        id: materialId,
        title: payload.title.trim(),
        subject: payload.subject.trim(),
        pages: payload.pages,
        updatedAt: 'Updated today',
        summary: payload.summary.trim(),
        sections: payload.sections,
        pdfFileName: pdfFileName || `${payload.title.trim().replace(/[^a-zA-Z0-9]+/g, '_')}.pdf`,
        pdfSizeBytes,
        pdfMimeType: 'application/pdf',
        pdfUrl,
      }

      let nextItems: StudyMaterialItem[]
      try {
        nextItems = dashboardService.saveStudyMaterial(saved)
      } catch {
        nextItems = dashboardService.saveStudyMaterial({ ...saved, pdfUrl: undefined })
      }

      return {
        item: saved,
        items: nextItems.map((entry) => ({
          ...entry,
          pdfUrl: entry.pdfUrl || sessionBlobUrls.get(entry.id),
        })),
      }
    }

    const formData = new FormData()
    formData.append('title', payload.title.trim())
    formData.append('subject', payload.subject.trim())
    formData.append('pages', String(payload.pages))
    formData.append('summary', payload.summary.trim())
    formData.append('sections', JSON.stringify(payload.sections))
    if (payload.file) {
      formData.append('file', payload.file)
    }

    const config = {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (event: { loaded?: number; total?: number }) => {
        if (event.total && payload.onUploadProgress) {
          payload.onUploadProgress(Math.round(((event.loaded ?? 0) / event.total) * 100))
        }
      },
    }

    const { data } = payload.id
      ? await api.put<unknown>(`/materials/${encodeURIComponent(payload.id)}`, formData, config)
      : await api.post<unknown>('/materials/', formData, config)

    const normalized = normalizeMaterialRecord(unwrapApiData<unknown>(data))
    const items = await materialService.listMaterials()
    return { item: normalized ?? items[0], items }
  },

  async deleteMaterial(materialId: string): Promise<StudyMaterialItem[]> {
    if (isDevSession()) {
      sessionBlobUrls.delete(materialId)
      return dashboardService.deleteStudyMaterial(materialId)
    }
    await api.delete(`/materials/${encodeURIComponent(materialId)}`)
    return materialService.listMaterials()
  },

  resolvePdfUrl(item: StudyMaterialItem): string {
    const direct = item.pdfUrl || sessionBlobUrls.get(item.id)
    if (direct) return direct
    return buildFallbackPdfDataUrl(item)
  },

  downloadMaterialPdf(item: StudyMaterialItem): void {
    const url = materialService.resolvePdfUrl(item)
    if (!url || typeof document === 'undefined') return
    const link = document.createElement('a')
    link.href = url
    link.download =
      item.pdfFileName ||
      `${item.title.trim().replace(/[^a-zA-Z0-9]+/g, '_') || 'study-material'}.pdf`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  },
}