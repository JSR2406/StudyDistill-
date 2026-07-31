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
    const { text, provider = 'openrouter', mode } = body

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
      const result = await summarizeTextWithOpenRouter(text, mode, body.model)
      return NextResponse.json(result)
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error('[/api/summarize/text] Error:', message)
    
    let userFriendlyError = 'Failed to summarize text.'
    if (message.includes('429') && message.toLowerCase().includes('quota')) {
      userFriendlyError = 'Google Gemini API free tier quota exceeded! Please switch to the "OpenRouter" provider tab at the top to continue summarizing.'
    }

    return NextResponse.json({ error: userFriendlyError, details: message }, { status: 500 })
  }
}
