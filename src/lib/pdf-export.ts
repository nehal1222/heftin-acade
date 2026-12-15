import type { BankQuestion } from '@/services/academy-workspace.service'

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * Generates a formatted, print-ready PDF document for Question Bank items using
 * a hidden iframe print flow (iframe-safe, never calls window.open/window.alert).
 */
export function exportQuestionsToPdf(
  questions: BankQuestion[],
  options?: { title?: string; organizationLabel?: string },
): void {
  if (typeof document === 'undefined' || questions.length === 0) return

  const title = options?.title?.trim() || 'Heftin Academy — Question Bank'
  const orgLabel = options?.organizationLabel?.trim() || 'All Organizations'
  const generatedAt = new Date().toLocaleString()

  const rowsHtml = questions
    .map((q, index) => {
      const typeLabel = q.type === 'prelims_mcq' ? 'Prelims MCQ' : 'Mains Descriptive'
      const optionsHtml =
        q.type === 'prelims_mcq' && q.options.length > 0
          ? `<ol class="opts">${q.options
              .map(
                (opt, idx) =>
                  `<li class="${idx === q.correctIndex ? 'correct' : ''}"><strong>${String.fromCharCode(65 + idx)}.</strong> ${escapeHtml(opt)}${idx === q.correctIndex ? ' <em>(Correct)</em>' : ''}</li>`,
              )
              .join('')}</ol>`
          : ''

      return `
        <article class="q-card">
          <div class="q-meta">
            <span>Q${index + 1}</span>
            <span>${escapeHtml(typeLabel)}</span>
            <span>${escapeHtml(q.subject)} • ${escapeHtml(q.topic)}</span>
            <span>Difficulty: ${escapeHtml(q.difficulty.toUpperCase())}</span>
            <span>${q.marks} Marks</span>
            ${q.orgName ? `<span>Org: ${escapeHtml(q.orgName)}</span>` : ''}
          </div>
          <p class="q-prompt">${escapeHtml(q.prompt)}</p>
          ${optionsHtml}
          ${
            q.modelAnswer
              ? `<div class="q-answer"><strong>Model Answer / Explanation:</strong> ${escapeHtml(q.modelAnswer)}</div>`
              : ''
          }
        </article>
      `
    })
    .join('')

  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${escapeHtml(title)}</title>
    <style>
      * { box-sizing: border-box; }
      body {
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        color: #0f172a;
        margin: 0;
        padding: 28px;
        background: #ffffff;
        line-height: 1.5;
      }
      header {
        border-bottom: 2px solid #0f172a;
        padding-bottom: 14px;
        margin-bottom: 22px;
      }
      header h1 {
        margin: 0 0 6px;
        font-size: 20px;
      }
      .sub {
        font-size: 12px;
        color: #475569;
        display: flex;
        flex-wrap: wrap;
        gap: 16px;
      }
      .q-card {
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        padding: 14px 16px;
        margin-bottom: 14px;
        page-break-inside: avoid;
      }
      .q-meta {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        font-size: 11px;
        color: #475569;
        margin-bottom: 8px;
        font-weight: 600;
      }
      .q-meta span {
        background: #f1f5f9;
        padding: 2px 8px;
        border-radius: 4px;
      }
      .q-prompt {
        font-size: 14px;
        font-weight: 600;
        margin: 0 0 10px;
      }
      .opts {
        list-style: none;
        padding: 0;
        margin: 0 0 10px;
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 6px;
        font-size: 13px;
      }
      .opts li {
        border: 1px solid #e2e8f0;
        border-radius: 6px;
        padding: 6px 8px;
      }
      .opts li.correct {
        border-color: #16a34a;
        background: #f0fdf4;
        color: #166534;
      }
      .q-answer {
        font-size: 12px;
        color: #334155;
        background: #f8fafc;
        border-left: 3px solid #0f172a;
        padding: 8px 10px;
        border-radius: 4px;
      }
      @media print {
        body { padding: 0; }
      }
    </style>
  </head>
  <body>
    <header>
      <h1>${escapeHtml(title)}</h1>
      <div class="sub">
        <span>Organization: ${escapeHtml(orgLabel)}</span>
        <span>Total Questions: ${questions.length}</span>
        <span>Generated: ${escapeHtml(generatedAt)}</span>
      </div>
    </header>
    ${rowsHtml}
  </body>
</html>`

  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  iframe.setAttribute('aria-hidden', 'true')
  document.body.appendChild(iframe)

  const doc = iframe.contentWindow?.document
  if (!doc) {
    document.body.removeChild(iframe)
    return
  }

  doc.open()
  doc.write(html)
  doc.close()

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe)
      }
    }, 1000)
  }

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus()
      iframe.contentWindow?.print()
    } finally {
      cleanup()
    }
  }, 150)
}