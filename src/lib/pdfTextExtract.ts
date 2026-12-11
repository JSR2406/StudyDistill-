import path from 'path'
import { pathToFileURL } from 'url'
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs'

export interface PdfExtractResult {
  text: string
  numPages: number
  info: Record<string, unknown>
}

export async function extractTextFromPdf(buffer: Buffer): Promise<PdfExtractResult> {
  GlobalWorkerOptions.workerSrc = pathToFileURL(
    path.join(
      process.cwd(),
      'node_modules',
      'pdfjs-dist',
      'legacy',
      'build',
      'pdf.worker.mjs'
    )
  ).href

  const standardFontDataUrl =
    pathToFileURL(
      path.join(process.cwd(), 'node_modules', 'pdfjs-dist', 'standard_fonts') + path.sep
    ).href
  const loadingTask = getDocument({
    data: new Uint8Array(buffer),
    standardFontDataUrl,
  })

  try {
    const pdf = await loadingTask.promise
    const pageTexts: string[] = []

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber)
      const textContent = await page.getTextContent()
      pageTexts.push(
        textContent.items
          .map((item) => {
            if (!('str' in item)) return ''
            return item.hasEOL ? `${item.str}\n` : item.str
          })
          .join(' ')
      )
    }

    const metadata = await pdf.getMetadata()

    return {
      text: pageTexts.join('\n\n').trim(),
      numPages: pdf.numPages,
      info: metadata.info
        ? metadata.info as Record<string, unknown>
        : {},
    }
  } finally {
    await loadingTask.destroy()
  }
}
