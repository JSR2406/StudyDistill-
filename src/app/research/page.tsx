'use client'

import { useState, useRef, useEffect, type ComponentProps } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Search, Sparkles, Loader2, Brain, Terminal,
  FileText, AlertCircle, Zap, Shield, Globe, Upload, X
} from 'lucide-react'
import Link from 'next/link'

const cn = (...c: (string | boolean | undefined)[]) => c.filter(Boolean).join(' ')
type SourceMode = 'none' | 'url' | 'file'

const MODELS = [
  { id: 'openrouter', name: 'OpenRouter (Flash)', icon: '⚡', color: 'text-indigo-400' },
  { id: 'gemini', name: 'Gemini 1.5 Pro', icon: '♊', color: 'text-blue-400' },
  { id: 'openai', name: 'OpenAI GPT-4o', icon: '🧠', color: 'text-emerald-400' },
]

export default function ResearchPage() {
  const [topic, setTopic] = useState('')
  const [provider, setProvider] = useState('openrouter')
  const [isRunning, setIsRunning] = useState(false)
  const [logs, setLogs] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [sourceMode, setSourceMode] = useState<SourceMode>('none')
  const [sourceUrl, setSourceUrl] = useState('')
  const [sourceFile, setSourceFile] = useState<File | null>(null)
  const sourceFileInputRef = useRef<HTMLInputElement>(null)
  const logEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [logs])

  const canStart = !!topic.trim() &&
    (sourceMode === 'none' ||
      (sourceMode === 'url' && !!sourceUrl.trim()) ||
      (sourceMode === 'file' && !!sourceFile))

  const startResearch = async () => {
    if (!topic.trim()) return
    if (sourceMode === 'url' && !sourceUrl.trim()) {
      setError('Enter a URL to extract source details.')
      return
    }
    if (sourceMode === 'file' && !sourceFile) {
      setError('Choose a document or text file to extract source details.')
      return
    }

    setIsRunning(true)
    setLogs(['Initializing Research Engine...'])
    setError(null)

    try {
      let body: BodyInit
      let headers: HeadersInit | undefined
      if (sourceMode === 'url') {
        body = JSON.stringify({ topic, provider, url: sourceUrl.trim() })
        headers = { 'Content-Type': 'application/json' }
      } else if (sourceMode === 'file' && sourceFile) {
        const formData = new FormData()
        formData.append('topic', topic)
        formData.append('provider', provider)
        formData.append('file', sourceFile)
        body = formData
      } else {
        body = JSON.stringify({ topic, provider })
        headers = { 'Content-Type': 'application/json' }
      }

      const response = await fetch('/api/research', {
        method: 'POST',
        headers,
        body,
      })

      if (!response.ok) {
        const data = await response.json().catch(() => null) as { error?: string } | null
        throw new Error(data?.error ?? 'Failed to start research')
      }

      const reader = response.body?.getReader()
      if (!reader) throw new Error('No response body')

      const decoder = new TextDecoder()
      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        const chunk = decoder.decode(value, { stream: true })
        setLogs(prev => [...prev, ...chunk.split('\n').filter(line => line.trim())])
      }
      const finalChunk = decoder.decode()
      if (finalChunk) {
        setLogs(prev => [...prev, ...finalChunk.split('\n').filter(line => line.trim())])
      }

      setIsRunning(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unexpected research error')
      setIsRunning(false)
    }

  }

  return (
    <div className="min-h-screen bg-[#050505] text-white selection:bg-indigo-500/30">
      {/* Background Orbs */}
      <div className="fixed top-0 left-0 w-full h-full overflow-hidden pointer-events-none -z-10">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-600/10 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-600/10 blur-[120px] rounded-full" />
      </div>

      {/* Nav */}
      <nav className="fixed top-0 w-full z-50 bg-black/50 backdrop-blur-xl border-b border-white/5 px-6 py-4 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center border border-white/10 group-hover:scale-110 transition-transform">
            <Brain className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold tracking-tight text-lg">StudyDistill <span className="text-indigo-400">Omni</span></span>
        </Link>
        <div className="flex items-center gap-4">
          <Link href="/" className="text-sm font-medium text-zinc-400 hover:text-white transition-colors">Home</Link>
          <div className="h-4 w-px bg-white/10" />
          <span className="text-xs font-mono text-indigo-400 uppercase tracking-widest">Deep Research v1.0</span>
        </div>
      </nav>

      <main className="max-w-4xl mx-auto pt-32 pb-20 px-6">
        {/* Header */}
        <div className="text-center space-y-4 mb-12">
          <motion.div 
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-[10px] font-bold uppercase tracking-widest text-indigo-400"
          >
            <Zap className="w-3 h-3" /> Multi-Agent Autonomous Research
          </motion.div>
          <motion.h1 
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
            className="text-4xl md:text-6xl font-black tracking-tight"
          >
            Deep Research <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400">Redefined.</span>
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
            className="text-zinc-400 max-w-xl mx-auto text-lg font-medium"
          >
            Deploy a swarm of AI agents to research, analyze, and synthesize production-grade reports on any topic in minutes.
          </motion.p>
        </div>

        {/* Search Bar */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3 }}
          className="relative group mb-12"
        >
          <div className="absolute inset-0 bg-gradient-to-r from-indigo-500/20 to-purple-500/20 rounded-[2rem] blur-xl opacity-0 group-focus-within:opacity-100 transition-opacity" />
          <div className="relative flex flex-col md:flex-row gap-4 p-2 bg-zinc-900/80 border border-white/10 rounded-[2rem] backdrop-blur-2xl ring-1 ring-white/5">
            <div className="flex-1 flex items-center px-6">
              <Search className="w-5 h-5 text-zinc-500" />
              <input 
                type="text" 
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Enter a research topic (e.g. Future of AGI in Healthcare)"
                className="w-full bg-transparent border-none focus:ring-0 text-zinc-200 placeholder:text-zinc-600 py-4 px-4 font-medium"
                onKeyDown={(e) => e.key === 'Enter' && !isRunning && startResearch()}
              />
            </div>
            <div className="flex items-center gap-2 p-1">
              <select 
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                className="bg-black/40 border border-white/5 text-zinc-400 text-xs font-bold py-3 px-4 rounded-2xl focus:outline-none focus:ring-1 focus:ring-indigo-500/50 appearance-none cursor-pointer"
              >
                {MODELS.map(m => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
              <button 
                onClick={startResearch}
                disabled={isRunning || !canStart}
                className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white px-8 py-3.5 rounded-[1.5rem] font-bold text-sm transition-all shadow-lg shadow-indigo-600/20 flex items-center gap-2"
              >
                {isRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                {isRunning ? 'Deploying...' : 'Start Research'}
              </button>
            </div>
          </div>
          <div className="relative px-4 pb-4 md:px-6">
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/5 bg-black/20 p-2">
              {([
                { id: 'none', label: 'Topic only' },
                { id: 'url', label: 'Web link' },
                { id: 'file', label: 'Document / file' },
              ] as const).map((source) => (
                <button
                  key={source.id}
                  type="button"
                  onClick={() => {
                    setSourceMode(source.id)
                    setError(null)
                  }}
                  className={cn(
                    'rounded-xl px-3 py-2 text-xs font-bold transition-colors',
                    sourceMode === source.id
                      ? 'bg-indigo-500/20 text-indigo-300'
                      : 'text-zinc-500 hover:text-zinc-300'
                  )}
                >
                  {source.label}
                </button>
              ))}
            </div>

            {sourceMode === 'url' && (
              <div className="mt-3 flex items-center gap-3 rounded-2xl border border-white/10 bg-black/20 px-4">
                <Globe className="w-4 h-4 shrink-0 text-zinc-500" />
                <input
                  type="url"
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://example.com/article-or-pdf"
                  className="w-full bg-transparent py-3 text-sm text-zinc-200 placeholder:text-zinc-600 focus:outline-none"
                  aria-label="Research source URL"
                />
              </div>
            )}

            {sourceMode === 'file' && (
              <div className="mt-3 flex items-center gap-3 rounded-2xl border border-white/10 bg-black/20 p-3">
                <input
                  ref={sourceFileInputRef}
                  type="file"
                  accept=".pdf,.txt,.md,.csv,.json,.html,.htm,.xml,.rtf,application/pdf,text/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) {
                      setSourceFile(file)
                      setError(null)
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => sourceFileInputRef.current?.click()}
                  className="flex items-center gap-2 rounded-xl bg-indigo-500/10 px-4 py-2 text-xs font-bold text-indigo-300 hover:bg-indigo-500/20"
                >
                  <Upload className="w-4 h-4" />
                  {sourceFile ? 'Replace file' : 'Choose document'}
                </button>
                {sourceFile ? (
                  <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
                    <span className="truncate text-xs text-zinc-400">{sourceFile.name}</span>
                    <button
                      type="button"
                      onClick={() => setSourceFile(null)}
                      className="text-zinc-500 hover:text-red-300"
                      aria-label="Remove source file"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <span className="text-xs text-zinc-600">PDF or plain-text document, up to 20 MB</span>
                )}
              </div>
            )}

            {error && (
              <div className="mt-3 flex items-start gap-2 rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                <AlertCircle className="mt-0.5 w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>
        </motion.div>

        {/* Log Window */}
        <AnimatePresence>
          {(isRunning || logs.length > 0) && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }}
              className="mt-8 rounded-[2rem] bg-black/40 border border-white/5 backdrop-blur-md overflow-hidden flex flex-col h-[400px] shadow-2xl"
            >
              <div className="px-6 py-4 border-b border-white/5 flex items-center justify-between bg-zinc-900/20">
                <div className="flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-indigo-400" />
                  <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500 px-2 py-0.5 rounded border border-white/5 bg-black/20">Live Pipeline Status</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className={cn("w-2 h-2 rounded-full", isRunning ? "bg-emerald-500 animate-pulse" : "bg-zinc-600")} />
                  <span className="text-[10px] font-bold text-zinc-500">{isRunning ? 'Running' : 'Complete'}</span>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto p-6 font-mono text-[13px] space-y-2 scrollbar-hide">
                {logs.map((log, i) => (
                  <div key={i} className={cn(
                    "flex gap-3",
                    log.includes('Error') ? "text-red-400" : log.includes('COMPLETE') ? "text-emerald-400 font-bold" : "text-zinc-400"
                  )}>
                    <span className="text-zinc-600 shrink-0">[{i}]</span>
                    <span className="break-all">{log}</span>
                  </div>
                ))}
                <div ref={logEndRef} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Features / Empty State */}
        {!isRunning && logs.length === 0 && (
          <div className="grid md:grid-cols-3 gap-6 opacity-60">
            {[
              { title: 'Multi-Agent', desc: 'Specialized agents for research, analysis, and writing.', icon: BriefcaseIcon },
              { title: 'Rich Exports', desc: 'Get your reports in PDF, DOCX, and JSON formats automatically.', icon: FileText },
              { title: 'LLM Agnostic', desc: 'Choose between Gemini, GPT-4o, and hundreds more.', icon: Shield }
            ].map((f, i) => (
              <div key={i} className="p-6 rounded-3xl bg-zinc-900/40 border border-white/5 space-y-3">
                <f.icon className="w-6 h-6 text-indigo-400" />
                <h3 className="font-bold text-sm">{f.title}</h3>
                <p className="text-xs text-zinc-500 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}

function BriefcaseIcon(props: ComponentProps<'svg'>) {
  return (
    <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="20" height="14" x="2" y="7" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
  )
}
