import path from 'path'
import { pathToFileURL } from 'url'
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs'

export interface PdfExtractResult {
  text: string
  numPages: number
  info: Record<string, unknown>
}

export async function extractTextFromPdf(buffer: Buffer): Promise<PdfExtractResult> {
  if (buffer.length > 20 * 1024 * 1024) throw new Error('PDF exceeds the 20 MB limit.')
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
    if (pdf.numPages > 200) throw new Error('PDF exceeds the 200-page extraction limit.')
    const pageTexts: string[] = []
    let characters = 0

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber)
      const textContent = await page.getTextContent()
      const pageText = textContent.items
          .map((item) => {
            if (!('str' in item)) return ''
            return item.hasEOL ? `${item.str}\n` : item.str
          })
          .join(' ')
      const markedPage = pageText.trim() ? `[PDF page ${pageNumber}]\n${pageText}` : ''
      characters += markedPage.length + 2
      if (characters > 500_000) throw new Error('PDF exceeds the text extraction limit.')
      if (markedPage) pageTexts.push(markedPage)
      page.cleanup()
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
