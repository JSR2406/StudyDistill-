/**
 * parseResult.ts
 * Safely parses AI model output (JSON or fenced JSON) into StudyDistillResult.
 */

import { StudyDistillResult } from '@/types'

export function parseStudyResult(raw: string): StudyDistillResult {
  // Strip markdown code fences if present
  let cleaned = raw.trim()
  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/)
  if (fenced) {
    cleaned = fenced[1].trim()
  }

  try {
    const parsed = JSON.parse(cleaned)
    return {
      summary: typeof parsed.summary === 'string' ? parsed.summary : '',
      keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints.filter(Boolean) : [],
      formulas: Array.isArray(parsed.formulas) ? parsed.formulas.filter(Boolean) : [],
      examQuestions: Array.isArray(parsed.examQuestions) ? parsed.examQuestions.filter(Boolean) : [],
    }
  } catch {
    // Fallback: treat entire response as summary
    console.warn('[parseStudyResult] JSON parse failed, using raw text as summary')
    return {
      summary: cleaned,
      keyPoints: [],
      formulas: [],
      examQuestions: [],
    }
  }
}
