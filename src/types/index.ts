export type Provider = 'gemini' | 'openrouter'
export type Mode = 'lecture' | 'paper'
export type LLMModel = 
  | 'google/gemini-2.0-flash-001'
  | 'anthropic/claude-3.5-sonnet'
  | 'meta-llama/llama-3.3-70b-instruct'
  | 'deepseek/deepseek-chat'
  | 'openai/gpt-4o';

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
  model?: LLMModel
}

export interface QAResponse {
  answer: string
}

export interface SummarizeTextRequest {
  text: string
  provider?: Provider
  mode: Mode
  model?: LLMModel
}

export interface ApiError {
  error: string
  details?: string
}
