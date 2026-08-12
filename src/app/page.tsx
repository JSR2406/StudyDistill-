'use client'

import { useState, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  FileText, AlignLeft, Link as LinkIcon, Sparkles, Cpu,
  BookOpen, FlaskConical, HelpCircle, Upload, Loader2, Send,
  AlertCircle, GraduationCap, CheckCircle2, Brain, X,
  Globe, RotateCcw, Video
} from 'lucide-react'
import { StudyDistillResult, Provider, Mode, LLMModel } from '@/types'
import Link from 'next/link'

// ─── Types ────────────────────────────────────────────────────────────────────
type Tab = 'upload' | 'text' | 'url'
interface ExtendedResult extends StudyDistillResult {
  _meta?: { extractedTitle?: string; wordCount?: number; url?: string }
}

const cn = (...c: (string | boolean | undefined)[]) => c.filter(Boolean).join(' ')

const MODELS: { id: LLMModel; name: string; icon: string }[] = [
  { id: 'google/gemini-2.0-flash-001', name: 'Gemini 2.0 Flash', icon: '⚡' },
  { id: 'anthropic/claude-3.5-sonnet', name: 'Claude 3.5 Sonnet', icon: '🎭' },
  { id: 'openai/gpt-4o', name: 'GPT-4o Premium', icon: '🧠' },
  { id: 'deepseek/deepseek-chat', name: 'DeepSeek Chat', icon: '🛸' },
  { id: 'meta-llama/llama-3.3-70b-instruct', name: 'Llama 3.3 70B', icon: '🦙' },
]

function ProviderToggle({ value, onChange, selectedModel, onModelChange }: { 
  value: Provider; 
  onChange: (v: Provider) => void;
  selectedModel: LLMModel;
  onModelChange: (m: LLMModel) => void;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center rounded-xl overflow-hidden border border-white/10 bg-black/20 p-1 backdrop-blur-md">
        {(['openrouter'] as Provider[]).map((p) => (
          <button key={p} onClick={() => onChange(p)}
            className={cn(
              "relative flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold tracking-widest uppercase transition-all duration-300 rounded-lg text-indigo-300",
              "bg-indigo-500/10 border border-indigo-500/20"
            )}
            aria-pressed={true}>
            <span className="relative z-10 flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-indigo-400" />
              Engine: OpenRouter
            </span>
          </button>
        ))}
      </div>

      <select 
        value={selectedModel}
        onChange={(e) => onModelChange(e.target.value as LLMModel)}
        className="bg-zinc-900 border border-white/10 text-zinc-200 text-xs font-bold py-2 px-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/50 appearance-none cursor-pointer hover:bg-zinc-800 transition-colors"
      >
        {MODELS.map(m => (
          <option key={m.id} value={m.id}>{m.icon} {m.name}</option>
        ))}
      </select>
    </div>
  )
}

// ─── Mode Toggle ──────────────────────────────────────────────────────────────
function ModeToggle({ value, onChange }: { value: Mode; onChange: (v: Mode) => void }) {
  return (
    <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-zinc-900 border border-white/5 shadow-inner">
      {(['lecture', 'paper'] as Mode[]).map((m) => (
        <button key={m} onClick={() => onChange(m)}
          className={cn(
            "relative flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-medium transition-colors z-10",
            value === m ? "text-indigo-300" : "text-zinc-500 hover:text-zinc-300"
          )}>
          {value === m && (
            <motion.div layoutId="modeBG"
              className="absolute inset-0 bg-white/10 rounded-xl border border-white/10 shadow-sm z-0"
              transition={{ type: 'spring', bounce: 0.2, duration: 0.5 }} />
          )}
          <span className="relative z-10 flex items-center gap-2">
            {m === 'lecture' ? <GraduationCap className="w-4 h-4" /> : <BookOpen className="w-4 h-4" />}
            {m === 'lecture' ? 'Lecture Notes' : 'Research Paper'}
          </span>
        </button>
      ))}
    </div>
  )
}

// ─── Result Card ──────────────────────────────────────────────────────────────
function ResultCard({ result, onReset }: { result: ExtendedResult; onReset: () => void }) {
  const [qaInput, setQaInput] = useState('')
  const [qaLoading, setQaLoading] = useState(false)
  const [qaAnswer, setQaAnswer] = useState<string | null>(null)
  const [qaError, setQaError] = useState<string | null>(null)
  const [provider, setProvider] = useState<Provider>('openrouter')
  const [selectedModel, setSelectedModel] = useState<LLMModel>('meta-llama/llama-3.3-70b-instruct')

  const context = [
    result.summary,
    result.keyPoints.length ? 'Key Points: ' + result.keyPoints.join('; ') : '',
    result.formulas.length ? 'Formulas: ' + result.formulas.join('; ') : '',
  ].filter(Boolean).join('\n\n')

  const askQuestion = async () => {
    if (!qaInput.trim()) return
    setQaLoading(true); setQaAnswer(null); setQaError(null)
    try {
      const res = await fetch('/api/qa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: qaInput, context, provider, mode: 'lecture', model: selectedModel }),
      })
      const contentType = res.headers.get('content-type')
      if (contentType && contentType.includes('text/html')) {
        const text = await res.text()
        console.error('Server returned HTML error in QA:', text)
        throw new Error('Server returned an HTML error page. Your dev server likely crashed. Check Next.js console logs.')
      }
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      setQaAnswer(data.answer)
    } catch (e) {
      setQaError(e instanceof Error ? e.message : 'Unknown error')
    } finally { setQaLoading(false) }
  }

  return (
    <motion.div initial={{ opacity: 0, y: 30, filter: 'blur(10px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }} className="space-y-6 relative z-10">

      {/* Header row */}
      <div className="flex items-start justify-between gap-4 bg-zinc-900/40 p-6 rounded-3xl border border-white/5 backdrop-blur-xl">
        <div>
          <h2 className="text-2xl font-bold bg-gradient-to-r from-zinc-100 to-zinc-400 bg-clip-text text-transparent">
            Study Notes Prepared
          </h2>
          {result._meta?.extractedTitle && (
            <p className="text-sm mt-1.5 text-zinc-400 font-medium">
              {result._meta.extractedTitle}
              {result._meta.wordCount && <span className="text-zinc-600"> · {result._meta.wordCount.toLocaleString()} words</span>}
            </p>
          )}
        </div>
        <button onClick={onReset}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 text-zinc-300 border border-white/5 transition-all shadow-lg hover:shadow-xl hover:text-white group">
          <RotateCcw className="w-3.5 h-3.5 group-hover:-rotate-90 transition-transform duration-500" /> Reset
        </button>
      </div>

      {/* URL source chip */}
      {result._meta?.url && (
        <a href={result._meta.url} target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs transition-colors bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 hover:bg-indigo-500/20">
          <Globe className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate max-w-sm">{result._meta.url}</span>
        </a>
      )}

      {/* Summary */}
      <div className="rounded-[2rem] p-8 space-y-4 bg-zinc-900/60 border border-white/5 shadow-2xl backdrop-blur-md relative overflow-hidden group">
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/5 to-purple-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-700" />
        <div className="flex items-center gap-3 relative z-10">
          <div className="w-8 h-8 rounded-full bg-indigo-500/20 flex items-center justify-center border border-indigo-500/30">
             <Brain className="w-4 h-4 text-indigo-300" />
          </div>
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-300/80">
            Executive Summary
          </span>
        </div>
        <p className="text-[15px] leading-relaxed text-zinc-300 relative z-10 font-medium">
          {result.summary || <span className="italic text-zinc-600">No summary generated.</span>}
        </p>
      </div>

      {/* 2-col grid: Key Concepts + Formulas */}
      <div className="grid md:grid-cols-2 gap-5">
        {/* Key Points */}
        <div className="rounded-[2rem] p-7 space-y-5 bg-zinc-900/40 border border-white/5 shadow-xl backdrop-blur-md flex flex-col hover:bg-zinc-900/60 transition-colors duration-500">
          <div className="flex items-center gap-3">
             <div className="w-8 h-8 rounded-full bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
             </div>
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-400/80">
              Key Concepts
            </span>
          </div>
          {result.keyPoints.length > 0 ? (
            <ul className="space-y-4 flex-1">
              {result.keyPoints.map((kp, i) => (
                <li key={i} className="flex items-start gap-3 group">
                  <span className="mt-[3px] w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-black shrink-0 bg-zinc-800 text-zinc-400 border border-white/5 group-hover:bg-emerald-500/20 group-hover:text-emerald-300 group-hover:border-emerald-500/30 transition-colors">
                    {i + 1}
                  </span>
                  <span className="text-[14px] leading-relaxed text-zinc-300 group-hover:text-zinc-100 transition-colors">{kp}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm italic text-zinc-600">None identified.</p>
          )}
        </div>

        {/* Formulas */}
        <div className="rounded-[2rem] p-7 space-y-5 bg-zinc-900/40 border border-white/5 shadow-xl backdrop-blur-md flex flex-col hover:bg-zinc-900/60 transition-colors duration-500">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-amber-500/10 flex items-center justify-center border border-amber-500/20">
               <FlaskConical className="w-4 h-4 text-amber-400" />
            </div>
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-amber-400/80">
              Core Formulas
            </span>
          </div>
          {result.formulas.length > 0 ? (
            <ul className="space-y-3 flex-1">
              {result.formulas.map((f, i) => (
                <li key={i} className="font-mono text-sm px-4 py-3 rounded-xl bg-black/40 text-amber-100/90 border border-white/5 shadow-inner leading-relaxed">
                  {f}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm italic text-zinc-600">None identified.</p>
          )}
        </div>
      </div>

      {/* Exam / Self-Assessment */}
      <div className="rounded-[2rem] p-8 space-y-5 bg-zinc-900/40 border border-white/5 shadow-xl backdrop-blur-md relative overflow-hidden group">
         <div className="absolute top-0 right-0 w-64 h-64 bg-fuchsia-500/5 rounded-full blur-3xl group-hover:bg-fuchsia-500/10 transition-colors duration-1000 -translate-y-1/2 translate-x-1/4" />
        <div className="flex items-center gap-3 relative z-10">
          <div className="w-8 h-8 rounded-full bg-fuchsia-500/10 flex items-center justify-center border border-fuchsia-500/20">
             <HelpCircle className="w-4 h-4 text-fuchsia-400" />
          </div>
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-fuchsia-400/80">
            Self-Assessment
          </span>
        </div>
        {result.examQuestions.length > 0 ? (
          <ol className="space-y-4 relative z-10">
            {result.examQuestions.map((q, i) => (
              <li key={i} className="flex items-start gap-4 text-[15px] p-4 rounded-2xl bg-white/[0.02] border border-white/[0.02] hover:bg-white/[0.04] transition-colors">
                <span className="shrink-0 w-7 h-7 rounded-lg text-xs font-black flex items-center justify-center bg-zinc-800 text-zinc-300 shadow-inner">
                  Q{i + 1}
                </span>
                <span className="text-zinc-200 font-medium leading-relaxed mt-[3px]">{q}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm italic text-zinc-600 relative z-10">No questions generated.</p>
        )}
      </div>

      {/* Q&A bar */}
      <div className="rounded-[2rem] p-8 space-y-5 bg-gradient-to-br from-indigo-950/40 to-black border border-indigo-500/20 shadow-2xl backdrop-blur-xl relative overflow-hidden">
        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-[0.03] mix-blend-overlay pointer-events-none" />
        
        <div className="flex items-center justify-between gap-4 flex-wrap relative z-10">
          <div className="space-y-1">
             <p className="text-lg font-bold text-indigo-100 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-400" /> Interactive AI Tutor
             </p>
             <p className="text-xs text-indigo-300/60 font-medium tracking-wide">RESEARCH WITH {MODELS.find(m => m.id === selectedModel)?.name.toUpperCase()}</p>
          </div>
          <ProviderToggle value={provider} onChange={setProvider} selectedModel={selectedModel} onModelChange={setSelectedModel} />
        </div>
        
        <div className="flex gap-3 relative z-10">
          <input type="text" value={qaInput} onChange={(e) => setQaInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && askQuestion()}
            placeholder="Ask anything about the extracted notes..."
            className="flex-1 rounded-2xl px-5 py-3.5 text-sm transition-all bg-black/40 text-zinc-100 border border-indigo-500/20 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-transparent shadow-inner"
            aria-label="Question input" />
          <button onClick={askQuestion} disabled={qaLoading || !qaInput.trim()}
            className="w-12 h-12 rounded-2xl flex items-center justify-center transition-all shrink-0 bg-indigo-500 hover:bg-indigo-400 text-white shadow-lg shadow-indigo-500/25 disabled:opacity-50 disabled:cursor-not-allowed border border-indigo-400/50"
            aria-label="Send question">
            {qaLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5 ml-1" />}
          </button>
        </div>
        
        <AnimatePresence>
          {qaAnswer && (
            <motion.div initial={{ opacity: 0, y: 10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }}
              className="p-5 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 relative z-10">
              <p className="text-[15px] leading-relaxed text-indigo-50 font-medium">
                {qaAnswer}
              </p>
            </motion.div>
          )}
          {qaError && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className="flex items-start gap-3 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 relative z-10">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <p className="text-sm font-medium leading-relaxed">{qaError}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function Home() {
  const [activeTab, setActiveTab] = useState<Tab>('upload')
  const [provider, setProvider] = useState<Provider>('openrouter')
  const [selectedModel, setSelectedModel] = useState<LLMModel>('meta-llama/llama-3.3-70b-instruct')
  const [mode, setMode] = useState<Mode>('lecture')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<ExtendedResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  // PDF
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [dragging, setDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Text
  const [lectureText, setLectureText] = useState('')

  // URL
  const [urlInput, setUrlInput] = useState('')

  const reset = () => {
    setResult(null); setError(null)
    setSelectedFile(null); setLectureText(''); setUrlInput('')
  }

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setDragging(false)
    const file = e.dataTransfer.files[0]
    const validTypes = ['application/pdf', 'video/mp4', 'video/mpeg', 'video/quicktime', 'video/webm']
    if (file && validTypes.includes(file.type)) { setSelectedFile(file); setError(null) }
    else setError('Please drop a valid PDF or Video (MP4) file.')
  }, [])

  const submit = async (endpoint: string, body: FormData | object, isForm = false) => {
    setLoading(true); setError(null); setResult(null)
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        ...(isForm ? { body: body as FormData } : {
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }),
      })
      
      const contentType = res.headers.get('content-type')
      if (contentType && contentType.includes('text/html')) {
        const text = await res.text()
        console.error('Server returned HTML error:', text)
        throw new Error('Server returned an HTML error page. Your dev server likely crashed or requires a hot restart. Check Next.js console logs.')
      }

      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Something went wrong processing your request.')
      setResult(data)
    } catch (e) { setError(e instanceof Error ? e.message : 'Unknown technical error occurred.') }
    finally { setLoading(false) }
  }

  const handleUploadSubmit = () => {
    if (!selectedFile) return
    const fd = new FormData()
    fd.append('file', selectedFile)
    fd.append('provider', provider)
    fd.append('mode', mode)
    fd.append('model', selectedModel)
    submit('/api/summarize/pdf', fd, true)
  }
  const handleTextSubmit = () => {
    if (!lectureText.trim()) return
    submit('/api/summarize/text', { text: lectureText, provider, mode, model: selectedModel })
  }
  const handleUrlSubmit = () => {
    if (!urlInput.trim()) return
    submit('/api/summarize/url', { url: urlInput.trim(), provider, mode, model: selectedModel })
  }

  const canSubmit =
    (activeTab === 'upload' && !!selectedFile) ||
    (activeTab === 'text' && !!lectureText.trim()) ||
    (activeTab === 'url' && !!urlInput.trim())

  const handleSubmit = () => {
    if (activeTab === 'upload') handleUploadSubmit()
    else if (activeTab === 'text') handleTextSubmit()
    else if (activeTab === 'url') handleUrlSubmit()
  }

  const TABS = [
    { id: 'upload' as const, label: 'Upload File', icon: <Upload className="w-4 h-4" /> },
    { id: 'text' as const, label: 'Raw Notes', icon: <AlignLeft className="w-4 h-4" /> },
    { id: 'url' as const, label: 'Web URL', icon: <LinkIcon className="w-4 h-4" /> },
  ]

  return (
    <div className="min-h-screen bg-grid-pattern relative overflow-hidden flex flex-col items-center">
      
      {/* Background glow effects */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-indigo-600/10 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] rounded-full bg-purple-600/10 blur-[140px] pointer-events-none" />

      {/* ── Navbar ─────────────────────────────────────────────────────── */}
      <nav className="w-full fixed top-0 z-50 border-b border-white/5 bg-black/40 backdrop-blur-2xl h-16 flex items-center justify-between px-6 2xl:px-12 shadow-2xl shadow-black/50">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/20 border border-white/10">
            <Brain className="w-4 h-4 text-white" />
          </div>
          <span className="font-extrabold text-lg bg-gradient-to-r from-white to-zinc-400 bg-clip-text text-transparent tracking-tight">
            StudyDistill
          </span>
        </div>
        <div className="flex items-center gap-6">
          <Link href="/research" className="text-sm font-medium text-zinc-400 hover:text-indigo-400 transition-colors flex items-center gap-2">
            <Sparkles className="w-4 h-4" /> Deep Research
          </Link>
          <ProviderToggle value={provider} onChange={setProvider} selectedModel={selectedModel} onModelChange={setSelectedModel} />
        </div>
      </nav>

      <main className="w-full max-w-3xl px-5 pt-32 pb-24 relative z-10 flex-1 flex flex-col justify-center">
        {/* ── Hero ─────────────────────────────────────────────────────── */}
        <AnimatePresence mode="wait">
        {!result && (
          <motion.div key="hero" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.5, ease: "easeOut" }} className="text-center space-y-5 pb-10">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs font-semibold text-zinc-300 backdrop-blur-md mb-2">
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" /> Multi-LLM · OpenRouter Powered
            </div>
            <h1 className="text-5xl md:text-6xl font-black text-white tracking-tight leading-[1.1] text-balance">
              Multi-LLM <br className="hidden md:block"/>
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400">Research Assistant.</span>
            </h1>
            <p className="text-[17px] text-zinc-400 max-w-xl mx-auto leading-relaxed font-medium">
              Analyze documents using the world's most powerful AI models. Switch between Gemini, Claude, and Llama to get the most accurate research insights.
            </p>
          </motion.div>
        )}
        </AnimatePresence>

        {/* ── Workspace card ────────────────────────────────────────────── */}
        {result ? (
          <ResultCard result={result} onReset={reset} />
        ) : (
          <motion.div initial={{ opacity: 0, scale: 0.96, filter: 'blur(10px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
            transition={{ delay: 0.1, duration: 0.5, type: 'spring', bounce: 0 }}
            className="rounded-[2.5rem] overflow-hidden bg-zinc-900/40 border border-white/10 shadow-2xl backdrop-blur-2xl ring-1 ring-white/5 relative z-20">
            
            <div className="absolute inset-0 bg-gradient-to-b from-white/5 to-transparent pointer-events-none" />

            {/* Mode toggle row */}
            <div className="px-8 pt-7 pb-6 border-b border-white/5 flex items-center justify-between relative z-10">
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-zinc-500">
                Extraction Mode
              </span>
              <ModeToggle value={mode} onChange={setMode} />
            </div>

            {/* Input tabs */}
            <div className="border-b border-white/5 flex px-4 relative z-10" role="tablist">
              {TABS.map((tab) => (
                <button key={tab.id} onClick={() => { setActiveTab(tab.id); setError(null) }}
                  className="relative flex items-center gap-2 px-6 py-4 text-sm font-semibold transition-colors flex-1 justify-center group"
                  role="tab" aria-selected={activeTab === tab.id}>
                  {activeTab === tab.id && (
                     <motion.div layoutId="activeTabIndicator"
                        className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.5)]" />
                  )}
                  <span className={cn("transition-colors flex items-center gap-2", activeTab === tab.id ? "text-indigo-300" : "text-zinc-500 group-hover:text-zinc-300")}>
                    {tab.icon}{tab.label}
                  </span>
                </button>
              ))}
            </div>

            {/* Tab content */}
            <div className="p-8 space-y-6 relative z-10">
              <AnimatePresence mode="wait">
                {/* Upload */}
                {activeTab === 'upload' && (
                  <motion.div key="upload" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.2 }}>
                    <div
                      onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
                      onDragLeave={() => setDragging(false)} onDrop={handleDrop}
                      onClick={() => fileInputRef.current?.click()}
                      className={cn(
                        "flex flex-col items-center justify-center gap-4 p-14 rounded-3xl border-2 border-dashed cursor-pointer transition-all duration-300 group",
                        dragging ? "border-indigo-500 bg-indigo-500/10" : selectedFile ? "border-emerald-500/50 bg-emerald-500/5" : "border-white/10 bg-black/20 hover:border-indigo-500/30 hover:bg-white/5"
                      )}
                      role="button" tabIndex={0} aria-label="Drop file here"
                      onKeyDown={(e) => e.key === 'Enter' && fileInputRef.current?.click()}>
                      <input ref={fileInputRef} type="file" accept="application/pdf,video/*" className="hidden"
                        onChange={(e) => { const f = e.target.files?.[0]; if (f) { setSelectedFile(f); setError(null) } }} />
                      
                      {selectedFile ? (
                        <div className="flex flex-col items-center gap-3 text-center">
                          <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 flex items-center justify-center p-4 border border-emerald-500/30">
                            <FileText className="w-8 h-8 text-emerald-400" />
                          </div>
                          <div>
                            <p className="text-base font-bold text-white">{selectedFile.name}</p>
                            <p className="text-sm text-emerald-400/80 font-medium mt-1">
                              {(selectedFile.size / 1024 / 1024).toFixed(2)} MB — Ready to scan
                            </p>
                          </div>
                          <button onClick={(e) => { e.stopPropagation(); setSelectedFile(null) }}
                            className="flex items-center gap-1.5 px-4 py-2 mt-2 rounded-xl text-xs font-semibold bg-white/5 hover:bg-red-500/20 hover:text-red-300 text-zinc-400 transition-colors">
                            <X className="w-3.5 h-3.5" /> Remove File
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-3">
                          <div className={cn(
                             "w-16 h-16 rounded-2xl flex items-center justify-center transition-all duration-500 shadow-inner",
                             dragging ? "bg-indigo-500/20 border border-indigo-500/30 scale-110" : "bg-white/5 border border-white/10 group-hover:bg-white/10"
                          )}>
                            <Upload className={cn("w-7 h-7 transition-colors", dragging ? "text-indigo-400" : "text-zinc-500 group-hover:text-indigo-300")} />
                          </div>
                          <div className="text-center">
                            <p className="text-[15px] font-semibold text-zinc-200">
                              Choose a PDF file or drag it here
                            </p>
                            <p className="text-xs text-zinc-500 mt-1.5 font-medium">
                              Maximum file size 20MB
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}

                {/* Text */}
                {activeTab === 'text' && (
                  <motion.div key="text" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.2 }}>
                    <textarea value={lectureText} onChange={(e) => setLectureText(e.target.value)}
                      placeholder="Paste your raw lecture notes, video transcript, or difficult text here..."
                      rows={10}
                      className="w-full rounded-3xl px-6 py-5 text-[15px] resize-y transition-all bg-black/20 text-zinc-200 border border-white/10 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-transparent shadow-inner font-medium leading-relaxed"
                      aria-label="Lecture text" />
                    <div className="flex items-center justify-between mt-3 px-2">
                      <span className="text-xs font-semibold text-zinc-500">
                        {lectureText.length.toLocaleString()} characters
                      </span>
                      {lectureText && (
                        <button onClick={() => setLectureText('')}
                          className="flex items-center gap-1.5 text-xs font-semibold hover:text-red-400 text-zinc-500 transition-colors">
                          <X className="w-3.5 h-3.5" /> Clear All
                        </button>
                      )}
                    </div>
                  </motion.div>
                )}

                {/* URL */}
                {activeTab === 'url' && (
                  <motion.div key="url" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.2 }} className="space-y-4">
                    <div className="relative group">
                      <div className="absolute inset-0 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-2xl blur opacity-20 group-hover:opacity-40 transition-opacity" />
                      <div className="relative flex items-center bg-zinc-900 border border-white/10 rounded-2xl overflow-hidden focus-within:ring-2 focus-within:ring-indigo-500/50 focus-within:border-transparent">
                         <div className="pl-5 pr-2 py-4">
                            <Globe className="w-5 h-5 text-zinc-500 group-focus-within:text-indigo-400 transition-colors" />
                         </div>
                        <input type="url" value={urlInput} onChange={(e) => setUrlInput(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleUrlSubmit()}
                          placeholder="https://en.wikipedia.org/wiki/Quantum_mechanics"
                          className="w-full py-4 pr-5 text-[15px] bg-transparent text-zinc-200 placeholder:text-zinc-600 focus:outline-none font-medium"
                          aria-label="URL input" />
                      </div>
                    </div>
                    {urlInput.includes('youtube.com') || urlInput.includes('youtu.be') ? (
                      <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 flex gap-3 items-start">
                        <Video className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        <p className="text-xs text-amber-200/90 font-medium leading-relaxed">
                          YouTube link detected! We'll try to extract the transcript. For high-precision notes (visuals + audio), uploading the video file in the <strong>Upload File</strong> tab is recommended.
                        </p>
                      </div>
                    ) : (
                      <div className="bg-indigo-500/10 border border-indigo-500/10 rounded-xl p-4 flex gap-3 items-start">
                        <Sparkles className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                        <p className="text-xs text-indigo-200/70 font-medium leading-relaxed">
                          Works with public pages like Wikipedia, academic blogs, and news sites. Pages requiring login or heavy dynamic JavaScript may not extract perfectly.
                        </p>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Error */}
              <AnimatePresence>
                {error && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                     <div className="flex items-start gap-3 px-5 py-4 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 mt-2">
                       <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                       <p className="text-[15px] font-medium">{error}</p>
                     </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* CTA */}
              <motion.button onClick={handleSubmit} disabled={!canSubmit || loading}
                whileHover={{ scale: canSubmit && !loading ? 1.02 : 1 }}
                whileTap={{ scale: canSubmit && !loading ? 0.98 : 1 }}
                className={cn(
                  "w-full flex items-center justify-center gap-2 py-4 rounded-2xl font-bold text-[15px] transition-all shadow-lg overflow-hidden relative",
                  canSubmit && !loading
                    ? "bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-500/25 border border-indigo-400/50"
                    : "bg-white/5 text-zinc-500 cursor-not-allowed border border-white/5"
                )}
                aria-label="Generate study notes">
                
                {canSubmit && !loading && (
                   <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent translate-x-[-100%] animate-[shimmer_2s_infinite]" />
                )}

                <span className="relative z-10 flex items-center gap-2">
                  {loading
                    ? <><Loader2 className="w-5 h-5 animate-spin" /> Scanning & Processing...</>
                    : <><Sparkles className="w-5 h-5" /> Generate Deep Notes</>}
                </span>
              </motion.button>
            </div>
          </motion.div>
        )}
      </main>

      {/* Footer */}
      <footer className="text-center py-8 relative z-10 opacity-70">
        <p className="text-xs font-semibold tracking-wide text-zinc-600">
          STUDYDISTILL V2.0 · POWERED BY GEMINI NATIVE & OPENROUTER
        </p>
      </footer>
    </div>
  )
}
