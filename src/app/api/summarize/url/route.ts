/**
 * POST /api/summarize/url
 * JSON body: { url: string, provider?: "gemini"|"openrouter", mode: "lecture"|"paper" }
 *
 * Fetches the URL, extracts readable text, then summarizes with the given provider.
 * Returns StudyDistillResult + metadata { extractedTitle, wordCount, url }
 */

import { NextRequest, NextResponse } from 'next/server'
import { Mode, Provider } from '@/types'
import { extractTextFromUrl } from '@/lib/urlExtract'
import { summarizeTextWithGemini } from '@/lib/geminiClient'
import { summarizeTextWithOpenRouter } from '@/lib/openRouterClient'

export const runtime = 'nodejs'
export const maxDuration = 60

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { url, provider = 'openrouter', mode } = body as {
      url?: string
      provider?: Provider
      mode?: Mode
    }

    // Validate
    if (!url || typeof url !== 'string' || !url.trim()) {
      return NextResponse.json({ error: '`url` field is required.' }, { status: 400 })
    }
    if (!['lecture', 'paper'].includes(mode ?? '')) {
      return NextResponse.json({ error: 'Invalid mode. Must be "lecture" or "paper".' }, { status: 400 })
    }

    console.log(`[/api/summarize/url] Fetching: ${url}, provider=${provider}, mode=${mode}`)

    // Step 1: Extract text from URL
    const { text, title, wordCount } = await extractTextFromUrl(url)

    console.log(`[/api/summarize/url] Extracted ${wordCount} words, title="${title}"`)

    // Step 2: Summarize
    let result
    if (provider === 'gemini') {
      result = await summarizeTextWithGemini(text, mode!)
    } else {
      result = await summarizeTextWithOpenRouter(text, mode!, body.model)
    }

    return NextResponse.json({
      ...result,
      _meta: { extractedTitle: title, wordCount, url },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error('[/api/summarize/url] Error:', message)

    let userFriendlyError = message
    if (message.includes('429') && message.toLowerCase().includes('quota')) {
      userFriendlyError = 'Google Gemini API free tier quota exceeded! Please switch to the "OpenRouter" provider tab at the top to continue.'
    }

    // Surface extraction errors as 422 (unprocessable), AI errors as 500
    const isExtractionError =
      message.includes('fetch') ||
      message.includes('HTTP') ||
      message.includes('URL') ||
      message.includes('timeout') ||
      message.includes('extract')

    return NextResponse.json(
      { error: userFriendlyError },
      { status: isExtractionError ? 422 : 500 }
    )
  }
}
