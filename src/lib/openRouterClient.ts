/**
 * openRouterClient.ts
 * OpenRouter integration using the openai SDK (OpenAI-compatible API).
 *
 * Limits:
 *  - Default model: google/gemini-2.0-flash-001 (fast, cheap, 1M context)
 *  - Fallback summarization model: meta-llama/llama-3.3-70b-instruct
 *  - Max single call: ~128k tokens for most models
 *  - For long PDFs: text is chunked and each chunk is summarized, then merged
 */

import OpenAI from 'openai'
import { StudyDistillResult, Mode } from '@/types'
import { getSystemPrompt, QA_SYSTEM_PROMPT, buildQAUserMessage } from './prompts'
import { parseStudyResult } from './parseResult'
import { chunkText } from './chunkText'

// Preferred default models on OpenRouter
const DEFAULT_SUMMARIZE_MODEL = 'meta-llama/llama-3.3-70b-instruct'
const DEFAULT_QA_MODEL = 'meta-llama/llama-3.3-70b-instruct'

function getClient(): OpenAI {
  const apiKey = process.env.OPENROUTER_API_KEY
  if (!apiKey) throw new Error('OPENROUTER_API_KEY is not set')

  return new OpenAI({
    baseURL: 'https://openrouter.ai/api/v1',
    apiKey,
    defaultHeaders: {
      'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
      'X-Title': process.env.NEXT_PUBLIC_APP_NAME ?? 'StudyDistill',
    },
  })
}

async function callOpenRouter(
  client: OpenAI,
  systemPrompt: string,
  userMessage: string,
  model: string,
  temperature = 0.3
): Promise<string> {
  const completion = await client.chat.completions.create({
    model,
    temperature,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userMessage },
    ],
  })
  return completion.choices[0]?.message?.content ?? ''
}

/**
 * Summarize text (possibly chunked) via OpenRouter.
 * If text is long, it's split into chunks → each summarized → merged into final result.
 */
export async function summarizeTextWithOpenRouter(
  text: string,
  mode: Mode,
  model: string = DEFAULT_SUMMARIZE_MODEL
): Promise<StudyDistillResult> {
  const client = getClient()
  const systemPrompt = getSystemPrompt(mode)

  const chunks = chunkText(text, 200000)
  console.log(`[OpenRouter] Summarizing ${chunks.length} chunk(s), mode=${mode}, model=${model}`)

  if (chunks.length === 1) {
    const raw = await callOpenRouter(client, systemPrompt, `Content to analyze:\n\n${chunks[0]}`, model)
    return parseStudyResult(raw)
  }

  // Summarize each chunk, then merge
  const chunkSummaries: string[] = []
  for (let i = 0; i < chunks.length; i++) {
    const raw = await callOpenRouter(
      client,
      systemPrompt,
      `This is part ${i + 1} of ${chunks.length}. Summarize the content:\n\n${chunks[i]}`,
      model
    )
    const parsed = parseStudyResult(raw)
    chunkSummaries.push(
      `Summary: ${parsed.summary}\nKey Points: ${parsed.keyPoints.join('; ')}\nFormulas: ${parsed.formulas.join('; ')}`
    )
  }

  // Merge all chunk summaries into a final structured result
  const mergeSystemPrompt = getSystemPrompt(mode)
  const mergePrompt = `Below are summaries of different parts of the same document. Combine them into one coherent, structured study summary.\n\n${chunkSummaries.map((s, i) => `--- Part ${i + 1} ---\n${s}`).join('\n\n')}`

  const mergeRaw = await callOpenRouter(client, mergeSystemPrompt, mergePrompt, model, 0.2)
  return parseStudyResult(mergeRaw)
}

/**
 * Answer a question using OpenRouter with the provided context.
 */
export async function qaWithOpenRouter(context: string, question: string, mode: Mode, model: string = DEFAULT_QA_MODEL): Promise<string> {
  const client = getClient()

  console.log(`[OpenRouter] Q&A — question="${question.slice(0, 80)}...", model=${model}`)

  const answer = await callOpenRouter(
    client,
    QA_SYSTEM_PROMPT,
    buildQAUserMessage(context, question),
    model,
    0.2
  )

  return answer || 'No answer generated.'
}
