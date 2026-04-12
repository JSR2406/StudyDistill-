export type Provider = 'gemini' | 'openrouter'
export type Mode = 'lecture' | 'paper'

export interface StudyDistillResult {
  summary: string
  keyPoints: string[]
  formulas: string[]
  examQuestions: string[]
}

export interface QARequest {
  provider: Provider
  mode: Mode
  context: string
  question: string
}

export interface QAResponse {
  answer: string
}

export interface SummarizeTextRequest {
  text: string
  provider?: Provider
  mode: Mode
}

export interface ApiError {
  error: string
  details?: string
}
