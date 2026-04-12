/**
 * pdfTextExtract.ts
 * Extracts plain text from a PDF buffer using pdf-parse.
 * Used by the OpenRouter path (Gemini uses native PDF bytes).
 */

// pdf-parse ships CommonJS; use createRequire to import it safely in ESM context
import { createRequire } from 'module'
const require = createRequire(import.meta.url)
// eslint-disable-next-line @typescript-eslint/no-require-imports
const pdfParse = require('pdf-parse') as (
  buffer: Buffer,
  options?: object
) => Promise<{ text: string; numpages: number; info: Record<string, unknown> }>

export interface PdfExtractResult {
  text: string
  numPages: number
  info: Record<string, unknown>
}

export async function extractTextFromPdf(buffer: Buffer): Promise<PdfExtractResult> {
  const data = await pdfParse(buffer)
  return {
    text: data.text,
    numPages: data.numpages,
    info: (data.info || {}) as Record<string, unknown>,
  }
}
