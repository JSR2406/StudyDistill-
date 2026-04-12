/**
 * geminiClient.ts
 * Gemini API integration using @google/genai.
 *
 * PDF understanding: sends PDF bytes as inline_data with mime_type application/pdf
 * — official Gemini document understanding pattern.
 *
 * Limits:
 *  - Inline PDF max: 20 MB per file, 3600 pages total per request
 *  - Token context window: gemini-2.0-flash supports up to 1M tokens
 *  - For very large PDFs prefer File API (upload first, then reference by URI)
 */

import { GoogleGenAI } from '@google/genai'
import { StudyDistillResult, Mode } from '@/types'
import { getSystemPrompt, QA_SYSTEM_PROMPT, buildQAUserMessage } from './prompts'
import { parseStudyResult } from './parseResult'

const MODEL = 'gemini-2.0-flash'

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) throw new Error('GEMINI_API_KEY is not set')
  return new GoogleGenAI({ apiKey })
}

/**
 * Summarize a PDF using Gemini's document understanding (inline PDF bytes).
 * The PDF is base64-encoded and sent as inline_data — no need to pre-extract text.
 */
export async function summarizePdfWithGemini(
  fileBuffer: Buffer,
  filename: string,
  mode: Mode
): Promise<StudyDistillResult> {
  const ai = getClient()
  const systemPrompt = getSystemPrompt(mode)

  const base64Data = fileBuffer.toString('base64')

  const userPrompt = `Please analyze this PDF document${filename ? ` ("${filename}")` : ''} and produce study notes per the instructions.`

  console.log(`[Gemini] Summarizing PDF: ${filename} (${fileBuffer.length} bytes), mode=${mode}`)

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: [
      {
        role: 'user',
        parts: [
          {
            inlineData: {
              mimeType: 'application/pdf',
              data: base64Data,
            },
          },
          { text: userPrompt },
        ],
      },
    ],
    config: {
      systemInstruction: systemPrompt,
      temperature: 0.3,
    },
  })

  const raw = response.text ?? ''
  return parseStudyResult(raw)
}

/**
 * Summarize plain text (lecture transcript, pasted notes) with Gemini.
 */
export async function summarizeTextWithGemini(text: string, mode: Mode): Promise<StudyDistillResult> {
  const ai = getClient()
  const systemPrompt = getSystemPrompt(mode)

  console.log(`[Gemini] Summarizing text (${text.length} chars), mode=${mode}`)

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: [
      {
        role: 'user',
        parts: [{ text: `Here is the content to analyze:\n\n${text}` }],
      },
    ],
    config: {
      systemInstruction: systemPrompt,
      temperature: 0.3,
    },
  })

  const raw = response.text ?? ''
  return parseStudyResult(raw)
}

/**
 * Answer a question about a document using provided context.
 */
export async function qaWithGemini(context: string, question: string, mode: Mode): Promise<string> {
  const ai = getClient()

  console.log(`[Gemini] Q&A — question="${question.slice(0, 80)}..."`)

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: [
      {
        role: 'user',
        parts: [{ text: buildQAUserMessage(context, question) }],
      },
    ],
    config: {
      systemInstruction: QA_SYSTEM_PROMPT,
      temperature: 0.2,
    },
  })

  return response.text ?? 'No answer generated.'
}
