/**
 * POST /api/summarize/pdf
 * Accepts multipart/form-data with:
 *   - file: File (PDF)
 *   - provider: "gemini" | "openrouter" (default: "gemini")
 *   - mode: "lecture" | "paper"
 *
 * Returns StudyDistillResult
 */

import { NextRequest, NextResponse } from 'next/server'
import { Provider, Mode } from '@/types'
import { summarizeMediaWithGemini } from '@/lib/geminiClient'
import { extractTextFromPdf } from '@/lib/pdfTextExtract'
import { summarizeTextWithOpenRouter } from '@/lib/openRouterClient'

export const runtime = 'nodejs'
// Max 20 MB upload (Gemini inline limit)
export const maxDuration = 120

const SUPPORTED_MIMES = ['application/pdf', 'video/mp4', 'video/mpeg', 'video/quicktime', 'video/x-matroska', 'video/webm']

export async function POST(req: NextRequest) {
  try {
    // Fail early when the transport declares an oversized multipart body.
    // File-level checks still apply after parsing; the platform must cap ingress too.
    const declared = req.headers.get('content-length')
    if (declared && (!/^\d+$/.test(declared) || Number(declared) > 21 * 1024 * 1024)) {
      return NextResponse.json({ error: 'Upload too large.' }, { status: 413 })
    }
    const formData = await req.formData()

    const file = formData.get('file') as File | null
    const provider = (formData.get('provider') as Provider) ?? 'openrouter'
    const mode = (formData.get('mode') as Mode) ?? 'lecture'
    const model = (formData.get('model') as string) || undefined

    // Validate inputs
    if (!file) {
      return NextResponse.json({ error: 'No file provided.' }, { status: 400 })
    }
    
    if (!SUPPORTED_MIMES.includes(file.type)) {
      return NextResponse.json({ error: `Unsupported file type: ${file.type}. Please upload a PDF or Video file.` }, { status: 400 })
    }

    const MAX_BYTES = 20 * 1024 * 1024 // 20 MB
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'File too large. Maximum size is 20 MB.' }, { status: 400 })
    }

    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    console.log(`[/api/summarize/pdf] provider=${provider}, mode=${mode}, size=${buffer.length}B`)

    if (provider === 'gemini') {
      const result = await summarizeMediaWithGemini(buffer, file.name, file.type, mode!)
      return NextResponse.json(result)
    } else {
      // OpenRouter path only works for PDF (text extraction)
      if (file.type !== 'application/pdf') {
        return NextResponse.json({ 
          error: 'High-precision video analysis requires the Gemini Direct engine (Quota Exceeded). Currently, OpenRouter only supports PDF document analysis.' 
        }, { status: 400 })
      }

      const { text, numPages } = await extractTextFromPdf(buffer)
      console.log(`[/api/summarize/pdf] Extracted ${text.length} chars from ${numPages} page(s)`)

      if (!text.trim()) {
        return NextResponse.json(
          { error: 'Could not extract text from PDF. The file may be image-only or encrypted.' },
          { status: 422 }
        )
      }

      const result = await summarizeTextWithOpenRouter(text, mode!, model)
      return NextResponse.json(result)
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error('[/api/summarize/pdf] Request failed')
    let userFriendlyError = 'Failed to summarize PDF.'
    
    // Check if it's a Gemini Quota Exceeded error
    if (message.includes('429') && message.toLowerCase().includes('quota')) {
      userFriendlyError = 'Google Gemini API free tier quota exceeded! Please switch to the "OpenRouter" provider tab at the top to continue summarizing.'
    }

    return NextResponse.json({ error: userFriendlyError }, { status: 500 })
  }
}
