/**
 * POST /api/qa
 * JSON body: { provider, mode, context, question }
 * Returns { answer: string }
 */

import { NextRequest, NextResponse } from 'next/server'
import { QARequest } from '@/types'
import { qaWithGemini } from '@/lib/geminiClient'
import { qaWithOpenRouter } from '@/lib/openRouterClient'

export const runtime = 'nodejs'
export const maxDuration = 60

export async function POST(req: NextRequest) {
  try {
    const body: QARequest = await req.json()
    const { provider = 'openrouter', mode = 'lecture', context, question } = body

    // Validate
    if (!context || typeof context !== 'string' || !context.trim()) {
      return NextResponse.json({ error: '`context` field is required.' }, { status: 400 })
    }
    if (!question || typeof question !== 'string' || !question.trim()) {
      return NextResponse.json({ error: '`question` field is required.' }, { status: 400 })
    }
    if (!['lecture', 'paper'].includes(mode)) {
      return NextResponse.json({ error: 'Invalid mode.' }, { status: 400 })
    }

    console.log(`[/api/qa] provider=${provider}, mode=${mode}, question="${question.slice(0, 80)}"`)

    let answer: string
    if (provider === 'gemini') {
      answer = await qaWithGemini(context, question, mode)
    } else {
      answer = await qaWithOpenRouter(context, question, mode, body.model)
    }

    return NextResponse.json({ answer })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error('[/api/qa] Error:', message)
    
    let userFriendlyError = 'Failed to answer question.'
    if (message.includes('429') && message.toLowerCase().includes('quota')) {
      userFriendlyError = 'Google Gemini API free tier quota exceeded! Please switch to the "OpenRouter" provider tab at the top to continue asking questions.'
    }

    return NextResponse.json({ error: userFriendlyError, details: message }, { status: 500 })
  }
}
