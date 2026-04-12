/**
 * POST /api/summarize/text
 * JSON body: { text: string, provider?: "gemini"|"openrouter", mode: "lecture"|"paper" }
 * Returns StudyDistillResult
 */

import { NextRequest, NextResponse } from 'next/server'
import { SummarizeTextRequest } from '@/types'
import { summarizeTextWithGemini } from '@/lib/geminiClient'
import { summarizeTextWithOpenRouter } from '@/lib/openRouterClient'

export const runtime = 'nodejs'
export const maxDuration = 60

export async function POST(req: NextRequest) {
  try {
    const body: SummarizeTextRequest = await req.json()
    const { text, provider = 'gemini', mode } = body

    // Validate
    if (!text || typeof text !== 'string' || !text.trim()) {
      return NextResponse.json({ error: '`text` field is required and must be non-empty.' }, { status: 400 })
    }
    if (!['lecture', 'paper'].includes(mode ?? '')) {
      return NextResponse.json({ error: 'Invalid mode. Must be "lecture" or "paper".' }, { status: 400 })
    }
    if (text.length > 500_000) {
      return NextResponse.json({ error: 'Text too long. Maximum 500,000 characters.' }, { status: 400 })
    }

    console.log(`[/api/summarize/text] provider=${provider}, mode=${mode}, length=${text.length}`)

    if (provider === 'gemini') {
      const result = await summarizeTextWithGemini(text, mode)
      return NextResponse.json(result)
    } else {
      const result = await summarizeTextWithOpenRouter(text, mode)
      return NextResponse.json(result)
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error('[/api/summarize/text] Error:', message)
    return NextResponse.json({ error: 'Failed to summarize text.', details: message }, { status: 500 })
  }
}
