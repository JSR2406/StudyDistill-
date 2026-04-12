'use client'

import { useState, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  FileText, AlignLeft, Link as LinkIcon, Sparkles, Cpu,
  BookOpen, FlaskConical, HelpCircle, Upload, Loader2, Send,
  AlertCircle, GraduationCap, CheckCircle2, Brain, X,
  RefreshCw, Globe, RotateCcw
} from 'lucide-react'
import { StudyDistillResult, Provider, Mode } from '@/types'

// ─── Types ────────────────────────────────────────────────────────────────────
type Tab = 'pdf' | 'text' | 'url'
interface ExtendedResult extends StudyDistillResult {
  _meta?: { extractedTitle?: string; wordCount?: number; url?: string }
}

const cn = (...c: (string | boolean | undefined)[]) => c.filter(Boolean).join(' ')

// ─── Provider Toggle ──────────────────────────────────────────────────────────
function ProviderToggle({ value, onChange }: { value: Provider; onChange: (v: Provider) => void }) {
  return (
    <div className="flex items-center rounded-lg overflow-hidden border"
      style={{ borderColor: 'var(--outline-variant)' }}>
      {(['gemini', 'openrouter'] as Provider[]).map((p) => (
        <button key={p} onClick={() => onChange(p)}
          className="relative flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-all duration-150"
          style={value === p
            ? { background: 'var(--primary)', color: '#fff' }
            : { background: 'var(--surface-white)', color: 'var(--text-muted)' }}
          aria-pressed={value === p}>
          {p === 'gemini' ? <Sparkles className="w-3 h-3" /> : <Cpu className="w-3 h-3" />}
          {p === 'gemini' ? 'Gemini' : 'OpenRouter'}
        </button>
      ))}
    </div>
  )
}

// ─── Mode Toggle ──────────────────────────────────────────────────────────────
function ModeToggle({ value, onChange }: { value: Mode; onChange: (v: Mode) => void }) {
  return (
    <div className="inline-flex items-center gap-1 p-1 rounded-xl"
      style={{ background: 'var(--surface-low)' }}>
      {(['lecture', 'paper'] as Mode[]).map((m) => (
        <motion.button key={m} onClick={() => onChange(m)}
          className="relative flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-colors"
          style={value === m ? { color: 'var(--primary)' } : { color: 'var(--text-faint)' }}>
          {value === m && (
            <motion.div layoutId="mode-bg"
              className="absolute inset-0 rounded-lg shadow-sm"
              style={{ background: 'var(--surface-white)' }}
              transition={{ type: 'spring', bounce: 0.2, duration: 0.35 }} />
          )}
          <span className="relative z-10 flex items-center gap-1.5">
            {m === 'lecture' ? <GraduationCap className="w-3.5 h-3.5" /> : <BookOpen className="w-3.5 h-3.5" />}
            {m === 'lecture' ? 'Lecture' : 'Research Paper'}
          </span>
        </motion.button>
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
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, mode: 'lecture', context, question: qaInput }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      setQaAnswer(data.answer)
    } catch (e) {
      setQaError(e instanceof Error ? e.message : 'Unknown error')
    } finally { setQaLoading(false) }
  }

  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }} className="space-y-6">

      {/* Header row */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold" style={{ color: 'var(--text)', letterSpacing: '-0.02em' }}>
            Study Notes
          </h2>
          {result._meta?.extractedTitle && (
            <p className="text-sm mt-0.5" style={{ color: 'var(--text-faint)' }}>
              {result._meta.extractedTitle}
              {result._meta.wordCount && ` · ${result._meta.wordCount.toLocaleString()} words`}
            </p>
          )}
        </div>
        <button onClick={onReset}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
          style={{ background: 'var(--surface-low)', color: 'var(--text-muted)' }}
          aria-label="Start over">
          <RotateCcw className="w-3 h-3" /> New Document
        </button>
      </div>

      {/* URL source chip */}
      {result._meta?.url && (
        <a href={result._meta.url} target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs transition-colors"
          style={{ background: 'var(--primary-fixed)', color: 'var(--primary)' }}>
          <Globe className="w-3 h-3 shrink-0" />
          <span className="truncate max-w-xs">{result._meta.url}</span>
        </a>
      )}

      {/* Summary */}
      <div className="rounded-2xl p-5 space-y-3" style={{ background: 'var(--surface-white)' }}>
        <div className="flex items-center gap-2">
          <Brain className="w-4 h-4" style={{ color: 'var(--primary)' }} />
          <span className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--text-faint)' }}>
            Summary
          </span>
        </div>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--text)', lineHeight: 1.7 }}>
          {result.summary || <span style={{ color: 'var(--text-faint)', fontStyle: 'italic' }}>No summary generated.</span>}
        </p>
      </div>

      {/* 2-col grid: Key Concepts + Formulas */}
      <div className="grid md:grid-cols-2 gap-4">
        {/* Key Points */}
        <div className="rounded-2xl p-5 space-y-3" style={{ background: 'var(--surface-white)' }}>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--primary)' }} />
            <span className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--text-faint)' }}>
              Key Concepts
            </span>
          </div>
          {result.keyPoints.length > 0 ? (
            <ul className="space-y-3">
              {result.keyPoints.map((kp, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="mt-1.5 w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0"
                    style={{ background: 'var(--primary-fixed)', color: 'var(--primary)' }}>
                    {i + 1}
                  </span>
                  <span className="text-sm leading-relaxed" style={{ color: 'var(--text)' }}>{kp}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm italic" style={{ color: 'var(--text-faint)' }}>None identified.</p>
          )}
        </div>

        {/* Formulas */}
        <div className="rounded-2xl p-5 space-y-3" style={{ background: 'var(--surface-white)' }}>
          <div className="flex items-center gap-2">
            <FlaskConical className="w-4 h-4" style={{ color: 'var(--primary)' }} />
            <span className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--text-faint)' }}>
              Core Formulas
            </span>
          </div>
          {result.formulas.length > 0 ? (
            <ul className="space-y-2">
              {result.formulas.map((f, i) => (
                <li key={i} className="font-mono text-xs px-3 py-2 rounded-lg"
                  style={{ background: 'var(--surface-low)', color: 'var(--text)', lineHeight: 1.6 }}>
                  {f}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm italic" style={{ color: 'var(--text-faint)' }}>None identified.</p>
          )}
        </div>
      </div>

      {/* Exam / Self-Assessment */}
      <div className="rounded-2xl p-5 space-y-3" style={{ background: 'var(--surface-white)' }}>
        <div className="flex items-center gap-2">
          <HelpCircle className="w-4 h-4" style={{ color: 'var(--primary)' }} />
          <span className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--text-faint)' }}>
            Self-Assessment
          </span>
        </div>
        {result.examQuestions.length > 0 ? (
          <ol className="space-y-3">
            {result.examQuestions.map((q, i) => (
              <li key={i} className="flex items-start gap-3 text-sm" style={{ color: 'var(--text)' }}>
                <span className="shrink-0 w-5 h-5 rounded-md text-xs font-bold flex items-center justify-center mt-0.5"
                  style={{ background: 'var(--primary-fixed)', color: 'var(--primary)' }}>
                  {i + 1}
                </span>
                <span style={{ lineHeight: 1.6 }}>{q}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm italic" style={{ color: 'var(--text-faint)' }}>No questions generated.</p>
        )}
      </div>

      {/* Q&A bar */}
      <div className="rounded-2xl p-5 space-y-3" style={{ background: 'var(--surface-white)' }}>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <p className="text-sm font-medium" style={{ color: 'var(--text)' }}>
            Ask about this document
          </p>
          <ProviderToggle value={provider} onChange={setProvider} />
        </div>
        <div className="flex gap-2">
          <input type="text" value={qaInput} onChange={(e) => setQaInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && askQuestion()}
            placeholder="Ask anything about this document…"
            className="flex-1 rounded-xl px-4 py-2.5 text-sm transition-all"
            style={{
              background: 'var(--surface-low)',
              color: 'var(--text)',
              border: 'none',
              outline: 'none',
            }}
            onFocus={(e) => { e.target.style.boxShadow = '0 0 0 2px var(--primary)' }}
            onBlur={(e) => { e.target.style.boxShadow = 'none' }}
            aria-label="Question input" />
          <button onClick={askQuestion} disabled={qaLoading || !qaInput.trim()}
            className="w-10 h-10 rounded-xl flex items-center justify-center transition-all shrink-0"
            style={{ background: 'var(--primary)', color: '#fff', opacity: !qaInput.trim() || qaLoading ? 0.4 : 1 }}
            aria-label="Send question">
            {qaLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </div>
        <AnimatePresence>
          {qaAnswer && (
            <motion.p initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className="text-sm leading-relaxed px-4 py-3 rounded-xl"
              style={{ background: 'var(--primary-fixed)', color: 'var(--text)', lineHeight: 1.7 }}>
              {qaAnswer}
            </motion.p>
          )}
          {qaError && (
            <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className="flex items-start gap-2 px-4 py-3 rounded-xl"
              style={{ background: 'var(--error-container)', color: 'var(--error)' }}>
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <p className="text-sm">{qaError}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function Home() {
  const [activeTab, setActiveTab] = useState<Tab>('pdf')
  const [provider, setProvider] = useState<Provider>('openrouter')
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
    if (file?.type === 'application/pdf') { setSelectedFile(file); setError(null) }
    else setError('Please drop a PDF file.')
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
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Something went wrong')
      setResult(data)
    } catch (e) { setError(e instanceof Error ? e.message : 'Unknown error') }
    finally { setLoading(false) }
  }

  const handlePdfSubmit = () => {
    if (!selectedFile) return
    const fd = new FormData()
    fd.append('file', selectedFile); fd.append('provider', provider); fd.append('mode', mode)
    submit('/api/summarize/pdf', fd, true)
  }
  const handleTextSubmit = () => {
    if (!lectureText.trim()) return
    submit('/api/summarize/text', { text: lectureText, provider, mode })
  }
  const handleUrlSubmit = () => {
    if (!urlInput.trim()) return
    submit('/api/summarize/url', { url: urlInput.trim(), provider, mode })
  }

  const canSubmit =
    (activeTab === 'pdf' && !!selectedFile) ||
    (activeTab === 'text' && !!lectureText.trim()) ||
    (activeTab === 'url' && !!urlInput.trim())

  const handleSubmit = () => {
    if (activeTab === 'pdf') handlePdfSubmit()
    else if (activeTab === 'text') handleTextSubmit()
    else handleUrlSubmit()
  }

  const TABS = [
    { id: 'pdf' as Tab, label: 'PDF Upload', icon: <FileText className="w-3.5 h-3.5" /> },
    { id: 'text' as Tab, label: 'Paste Text', icon: <AlignLeft className="w-3.5 h-3.5" /> },
    { id: 'url' as Tab, label: 'URL', icon: <LinkIcon className="w-3.5 h-3.5" /> },
  ]

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      {/* ── Navbar ─────────────────────────────────────────────────────── */}
      <nav className="sticky top-0 z-20 border-b px-6 h-14 flex items-center justify-between"
        style={{ background: 'rgba(249,249,249,0.85)', backdropFilter: 'blur(12px)', borderColor: 'var(--outline-variant)' }}>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg flex items-center justify-center"
            style={{ background: 'var(--primary)' }}>
            <Brain className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-base" style={{ color: 'var(--text)', letterSpacing: '-0.02em' }}>
            StudyDistill
          </span>
        </div>
        <div className="flex items-center gap-3">
          <ProviderToggle value={provider} onChange={setProvider} />
        </div>
      </nav>

      <main className="max-w-2xl mx-auto px-4 py-12 space-y-8">
        {/* ── Hero ─────────────────────────────────────────────────────── */}
        {!result && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }} className="text-center space-y-3 pb-2">
            <h1 className="text-4xl font-black" style={{ color: 'var(--text)', letterSpacing: '-0.03em', lineHeight: 1.1 }}>
              Turn any document<br />into study notes
            </h1>
            <p className="text-base" style={{ color: 'var(--text-faint)', lineHeight: 1.6 }}>
              The intellectual sanctuary for students and researchers. Distil dense lectures
              and complex papers into focused knowledge.
            </p>
          </motion.div>
        )}

        {/* ── Workspace card ────────────────────────────────────────────── */}
        {result ? (
          <ResultCard result={result} onReset={reset} />
        ) : (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.4 }}
            className="rounded-2xl overflow-hidden shadow-sm"
            style={{ background: 'var(--surface-white)', boxShadow: '0 12px 32px rgba(15,15,26,0.06)' }}>

            {/* Mode toggle row */}
            <div className="px-6 pt-5 pb-4 border-b flex items-center justify-between"
              style={{ borderColor: 'var(--outline-variant)' }}>
              <span className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--text-faint)' }}>
                Mode
              </span>
              <ModeToggle value={mode} onChange={setMode} />
            </div>

            {/* Input tabs */}
            <div className="border-b flex" style={{ borderColor: 'var(--outline-variant)' }}
              role="tablist">
              {TABS.map((tab) => (
                <button key={tab.id} onClick={() => { setActiveTab(tab.id); setError(null) }}
                  className="flex items-center gap-1.5 px-5 py-3 text-sm font-medium transition-colors relative"
                  style={activeTab === tab.id
                    ? { color: 'var(--primary)', borderBottom: '2px solid var(--primary)' }
                    : { color: 'var(--text-faint)', borderBottom: '2px solid transparent' }}
                  role="tab" aria-selected={activeTab === tab.id}>
                  {tab.icon}{tab.label}
                </button>
              ))}
            </div>

            {/* Tab content */}
            <div className="p-6 space-y-5">
              <AnimatePresence mode="wait">
                {/* PDF */}
                {activeTab === 'pdf' && (
                  <motion.div key="pdf" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}>
                    <div
                      onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
                      onDragLeave={() => setDragging(false)} onDrop={handleDrop}
                      onClick={() => fileInputRef.current?.click()}
                      className="flex flex-col items-center justify-center gap-3 p-12 rounded-xl border-2 border-dashed cursor-pointer transition-all"
                      style={{
                        borderColor: dragging ? 'var(--primary)' : selectedFile ? '#16a34a40' : 'var(--outline-variant)',
                        background: dragging ? 'var(--primary-fixed)' : selectedFile ? '#f0fdf4' : 'var(--surface-low)',
                      }}
                      role="button" tabIndex={0} aria-label="Drop PDF here"
                      onKeyDown={(e) => e.key === 'Enter' && fileInputRef.current?.click()}>
                      <input ref={fileInputRef} type="file" accept="application/pdf" className="hidden"
                        onChange={(e) => { const f = e.target.files?.[0]; if (f) { setSelectedFile(f); setError(null) } }} />
                      {selectedFile ? (
                        <div className="flex flex-col items-center gap-2">
                          <CheckCircle2 className="w-8 h-8" style={{ color: '#16a34a' }} />
                          <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>{selectedFile.name}</p>
                          <p className="text-xs" style={{ color: 'var(--text-faint)' }}>
                            {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                          </p>
                          <button onClick={(e) => { e.stopPropagation(); setSelectedFile(null) }}
                            className="flex items-center gap-1 text-xs transition-colors mt-1"
                            style={{ color: 'var(--text-faint)' }}>
                            <X className="w-3 h-3" /> Remove
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-2">
                          <div className="w-10 h-10 rounded-xl flex items-center justify-center"
                            style={{ background: 'var(--primary-fixed)' }}>
                            <Upload className="w-5 h-5" style={{ color: 'var(--primary)' }} />
                          </div>
                          <p className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                            Drag and drop your PDF here
                          </p>
                          <p className="text-xs" style={{ color: 'var(--text-faint)' }}>
                            Maximum file size 20MB
                          </p>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}

                {/* Text */}
                {activeTab === 'text' && (
                  <motion.div key="text" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}>
                    <textarea value={lectureText} onChange={(e) => setLectureText(e.target.value)}
                      placeholder="Paste your lecture notes, transcript, or reading here…"
                      rows={9}
                      className="w-full rounded-xl px-4 py-3.5 text-sm resize-y transition-all"
                      style={{
                        background: 'var(--surface-low)',
                        color: 'var(--text)',
                        border: 'none',
                        outline: 'none',
                        lineHeight: 1.7,
                      }}
                      onFocus={(e) => { e.target.style.boxShadow = '0 0 0 2px var(--primary)' }}
                      onBlur={(e) => { e.target.style.boxShadow = 'none' }}
                      aria-label="Lecture text" />
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-xs" style={{ color: 'var(--text-faint)' }}>
                        {lectureText.length.toLocaleString()} characters
                      </span>
                      {lectureText && (
                        <button onClick={() => setLectureText('')}
                          className="flex items-center gap-1 text-xs transition-colors"
                          style={{ color: 'var(--text-faint)' }}>
                          <X className="w-3 h-3" /> Clear
                        </button>
                      )}
                    </div>
                  </motion.div>
                )}

                {/* URL */}
                {activeTab === 'url' && (
                  <motion.div key="url" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }} className="space-y-3">
                    <div className="relative">
                      <Globe className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none"
                        style={{ color: 'var(--text-faint)' }} />
                      <input type="url" value={urlInput} onChange={(e) => setUrlInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleUrlSubmit()}
                        placeholder="https://example.com/lecture-notes"
                        className="w-full rounded-xl pl-10 pr-4 py-3.5 text-sm transition-all"
                        style={{ background: 'var(--surface-low)', color: 'var(--text)', border: 'none', outline: 'none' }}
                        onFocus={(e) => { e.target.style.boxShadow = '0 0 0 2px var(--primary)' }}
                        onBlur={(e) => { e.target.style.boxShadow = 'none' }}
                        aria-label="URL input" />
                    </div>
                    <p className="text-xs" style={{ color: 'var(--text-faint)', lineHeight: 1.6 }}>
                      Works with public pages — articles, Wikipedia, academic sites. Pages requiring login
                      or JavaScript rendering may not extract correctly.
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Error */}
              <AnimatePresence>
                {error && (
                  <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="flex items-start gap-3 px-4 py-3 rounded-xl"
                    style={{ background: 'var(--error-container)', color: 'var(--error)' }}>
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <p className="text-sm">{error}</p>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* CTA */}
              <motion.button onClick={handleSubmit} disabled={!canSubmit || loading}
                whileHover={{ scale: canSubmit && !loading ? 1.01 : 1 }}
                whileTap={{ scale: canSubmit && !loading ? 0.99 : 1 }}
                className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl font-semibold text-sm transition-all"
                style={{
                  background: canSubmit && !loading
                    ? 'linear-gradient(15deg, var(--primary), var(--primary-container))'
                    : 'var(--surface-card)',
                  color: canSubmit && !loading ? '#fff' : 'var(--text-faint)',
                  cursor: canSubmit && !loading ? 'pointer' : 'not-allowed',
                }}
                aria-label="Generate study notes">
                {loading
                  ? <><Loader2 className="w-4 h-4 animate-spin" /> Generating notes…</>
                  : <><Sparkles className="w-4 h-4" /> Generate Notes</>}
              </motion.button>
            </div>
          </motion.div>
        )}
      </main>

      {/* Footer */}
      <footer className="text-center py-8">
        <p className="text-xs" style={{ color: 'var(--text-faint)' }}>
          Powered by Gemini 2.0 Flash &amp; OpenRouter · StudyDistill v1.0
        </p>
      </footer>
    </div>
  )
}
