'use client'
import { useState, useRef } from 'react'
import { FileText, AlignLeft, Link as LinkIcon, Upload, ArrowRight, AlertCircle, RotateCcw, Send, BookOpen, FlaskConical, HelpCircle, X } from 'lucide-react'
import Link from 'next/link'
import StudioNav from './StudioNav'
import type { StudyDistillResult, Mode, LLMModel } from '@/types'

type Tab = 'upload' | 'text' | 'url'
type ExtendedResult = StudyDistillResult & { _meta?: { extractedTitle?: string; wordCount?: number; url?: string } }
type Source = { label: string; mode: Mode; model: LLMModel }
const MODELS: { id: LLMModel; name: string }[] = [
  { id:'meta-llama/llama-3.3-70b-instruct',name:'Llama 3.3 70B' },
  { id:'google/gemini-2.0-flash-001',name:'Gemini 2.0 Flash' },
  { id:'anthropic/claude-3.5-sonnet',name:'Claude 3.5 Sonnet' },
  { id:'openai/gpt-4o',name:'GPT-4o' },
  { id:'deepseek/deepseek-chat',name:'DeepSeek Chat' },
]
const TABS = [{id:'upload',label:'PDF file',Icon:Upload},{id:'text',label:'Paste notes',Icon:AlignLeft},{id:'url',label:'Web link',Icon:LinkIcon}] as const
const validUrl=(value:string)=>{try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password}catch{return false}}
function ModelSelect({value,onChange,disabled,id}:{value:LLMModel;onChange:(value:LLMModel)=>void;disabled?:boolean;id:string}){
  return <label className="studio-label" htmlFor={id}>Model <small>OpenRouter · availability may vary</small><select id={id} value={value} onChange={e=>onChange(e.target.value as LLMModel)} disabled={disabled}>{MODELS.map(m=><option value={m.id} key={m.id}>{m.name}</option>)}</select></label>
}
async function readResponse(res:Response){
  if(!res.headers.get('content-type')?.includes('application/json'))throw Error('The server returned an unexpected response. Please try again.')
  const data=await res.json()
  if(!res.ok)throw Error(typeof data.error==='string'?data.error:'The request could not be completed.')
  return data
}
function ResultCard({result,source,onReset}:{result:ExtendedResult;source:Source;onReset:()=>void}){
  const [question,setQuestion]=useState('')
  const [answer,setAnswer]=useState<string|null>(null)
  const [error,setError]=useState<string|null>(null)
  const [busy,setBusy]=useState(false)
  const [model,setModel]=useState(source.model)
  const inFlight=useRef(false)
  const context=[result.summary,result.keyPoints.join('; '),result.formulas.join('; ')].filter(Boolean).join('\n\n')
  async function askQuestion(){
    if(inFlight.current||!question.trim()||!context.trim())return
    inFlight.current=true;setBusy(true);setAnswer(null);setError(null)
    try{
      const data=await readResponse(await fetch('/api/qa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question,context,provider:'openrouter',mode:source.mode,model})}))
      if(typeof data.answer!=='string'||!data.answer.trim())throw Error('No answer was returned.')
      setAnswer(data.answer)
    }catch(e){setError(e instanceof Error?e.message:'The question could not be answered.')}finally{inFlight.current=false;setBusy(false)}
  }
  return <article className="studio-result">
    <div className="result-heading"><div><span className="studio-eyebrow">YOUR GENERATED NOTES</span><h1 id="result-heading">Study notes prepared</h1><p>Source: {result._meta?.extractedTitle||source.label} · {source.mode==='lecture'?'Lecture notes':'Research paper'}</p></div><button className="studio-secondary" onClick={onReset}><RotateCcw size={17}/> Start new notes</button></div>
    <div className="studio-notice"><AlertCircle size={19}/><span>AI-generated study aid. Check these notes against the original material. Follow-up answers use the extracted notes, not an independent source search.</span></div>
    <div className="result-sheet"><div className="paper-top"><span>01 / OVERVIEW</span><BookOpen size={22}/></div><h2>Summary</h2><p>{result.summary||'No summary returned.'}</p></div>
    <div className="result-grid">
      <section className="result-sheet"><div className="paper-top"><span>02 / REVIEW</span><BookOpen size={20}/></div><h2>Key concepts</h2>{result.keyPoints.length?<ol>{result.keyPoints.map((item,i)=><li key={i}>{item}</li>)}</ol>:<p>No concepts identified.</p>}</section>
      <section className="result-sheet"><div className="paper-top"><span>03 / REFERENCE</span><FlaskConical size={20}/></div><h2>Formulas</h2>{result.formulas.length?<ul className="formula-list">{result.formulas.map((item,i)=><li key={i}>{item}</li>)}</ul>:<p>No formulas identified.</p>}</section>
    </div>
    <section className="result-sheet"><div className="paper-top"><span>04 / PRACTICE</span><HelpCircle size={20}/></div><h2>Self-assessment</h2>{result.examQuestions.length?<ol>{result.examQuestions.map((item,i)=><li key={i}>{item}</li>)}</ol>:<p>No practice questions returned.</p>}</section>
    <section className="result-sheet"><h2>Ask about these notes</h2><p>Check your understanding by asking a follow-up question.</p>
      <ModelSelect id="qa-model" value={model} onChange={setModel} disabled={busy}/>
      <form onSubmit={e=>{e.preventDefault();void askQuestion()}} className="question-form"><label className="studio-label" htmlFor="question">Your question<input id="question" value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Explain the first concept in simpler words…" disabled={busy}/></label><button type="submit" disabled={busy||!question.trim()||!context.trim()} className="studio-primary"><Send size={17}/>{busy?'Waiting…':'Ask'}</button></form>
      {busy&&<p role="status">Waiting for a response.</p>}{error&&<p role="alert" className="studio-error">{error}</p>}{answer&&<div role="status" className="answer-panel">{answer}</div>}
    </section>
  </article>
}
export default function Home(){
  const [tab,setTab]=useState<Tab>('upload')
  const [model,setModel]=useState<LLMModel>('meta-llama/llama-3.3-70b-instruct')
  const [mode,setMode]=useState<Mode>('lecture')
  const [file,setFile]=useState<File|null>(null)
  const [text,setText]=useState('')
  const [url,setUrl]=useState('')
  const [loading,setLoading]=useState(false)
  const [error,setError]=useState<string|null>(null)
  const [dragging,setDragging]=useState(false)
  const [result,setResult]=useState<ExtendedResult|null>(null)
  const [source,setSource]=useState<Source|null>(null)
  const fileInput=useRef<HTMLInputElement>(null)
  const pending=useRef(false)
  function selectFile(next:File|undefined){
    if(!next)return
    if(next.type!=='application/pdf'){setError('Choose a PDF file. Video analysis is unavailable with the current provider.');return}
    if(!next.size||next.size>20*1024*1024){setError('Choose a nonempty PDF no larger than 20 MB. The host may enforce a smaller limit.');return}
    setFile(next);setError(null)
  }
  const canSubmit=tab==='upload'?!!file:tab==='text'?!!text.trim():validUrl(url.trim())
  async function submit(){
    if(pending.current||!canSubmit)return
    pending.current=true;setLoading(true);setError(null);setResult(null)
    try{
      let endpoint='/api/summarize/text';let body:BodyInit;let headers:HeadersInit|undefined
      const common={provider:'openrouter',mode,model}
      const descriptor={label:tab==='upload'?file!.name:tab==='text'?'Pasted notes':url.trim(),mode,model}
      if(tab==='upload'){
        endpoint='/api/summarize/pdf';const fd=new FormData();fd.append('file',file!);fd.append('provider',common.provider);fd.append('mode',mode);fd.append('model',model);body=fd
      }else{
        headers={'Content-Type':'application/json'}
        endpoint=tab==='url'?'/api/summarize/url':endpoint
        body=JSON.stringify({...common,...(tab==='url'?{url:url.trim()}:{text})})
      }
      const data=await readResponse(await fetch(endpoint,{method:'POST',headers,body}))
      if(typeof data.summary!=='string'||!['keyPoints','formulas','examQuestions'].every(key=>Array.isArray(data[key])&&data[key].every((item:unknown)=>typeof item==='string')))throw Error('Incomplete notes returned. Please try again.')
      setSource(descriptor);setResult(data)
    }catch(e){setError(e instanceof Error?e.message:'The source could not be processed.')}
    finally{pending.current=false;setLoading(false)}
  }
  return <div className="studio-app"><StudioNav active="notes"/><main id="workspace" className="studio-wrap">
    {result&&source?<ResultCard result={result} source={source} onReset={()=>{setResult(null);setSource(null);setError(null);setFile(null);setText('');setUrl('')}}/>:<>
      <header className="studio-intro"><div><span className="studio-eyebrow">01 / YOUR STUDY WORKBENCH</span><h1>Make sense of<br/><em>what you read.</em></h1></div><p>Turn your own PDF, notes or public web page into a structured study guide. Keep the source at hand and use the questions to test your understanding.</p></header>
      <div className="workbench-grid">
        <section className="workbench-card" aria-label="Prepare study notes">
          <div className="workbench-title"><span className="step-tag">01</span><div><h2>Add a source</h2><p>Choose the material you want to study.</p></div></div>
          <div className="source-tabs" aria-label="Source type">{TABS.map(({id,label,Icon})=><button type="button" aria-pressed={tab===id} disabled={loading} onClick={()=>{setTab(id);setError(null)}} key={id}><Icon size={17}/>{label}</button>)}</div>
          <form onSubmit={e=>{e.preventDefault();void submit()}}>
            {tab==='upload'&&<div className={'drop-zone '+(dragging?'dragging':'')} onDragOver={e=>{e.preventDefault();if(!loading)setDragging(true)}} onDragLeave={()=>setDragging(false)} onDrop={e=>{e.preventDefault();setDragging(false);if(!loading)selectFile(e.dataTransfer.files[0])}}>
              <input ref={fileInput} type="file" accept="application/pdf,.pdf" hidden onChange={e=>{selectFile(e.target.files?.[0]);e.target.value=''}} disabled={loading}/>
              {file?<><FileText size={36}/><strong>{file.name}</strong><p>{(file.size/1024/1024).toFixed(2)} MB · selected</p><div className="studio-inline"><button type="button" className="studio-secondary" disabled={loading} onClick={()=>fileInput.current?.click()}>Replace PDF</button><button type="button" className="studio-link" disabled={loading} onClick={()=>setFile(null)}><X size={16}/> Remove</button></div></>:<><Upload size={34}/><strong>Drop your PDF here</strong><p>Up to 20 MB; deployment limits may be lower.</p><button className="studio-secondary" type="button" disabled={loading} onClick={()=>fileInput.current?.click()}>Choose PDF</button></>}
            </div>}
            {tab==='text'&&<label className="studio-label" htmlFor="notes-text">Your notes<textarea id="notes-text" value={text} onChange={e=>setText(e.target.value)} maxLength={500000} rows={8} disabled={loading} placeholder="Paste lecture notes or a transcript…"/><small>{text.length.toLocaleString()} / 500,000 characters</small></label>}
            {tab==='url'&&<label className="studio-label" htmlFor="source-url">Public URL<input id="source-url" type="url" value={url} onChange={e=>setUrl(e.target.value)} disabled={loading} placeholder="https://example.com/article"/><small>Login-only pages and protected or dynamic content may not extract. No private links.</small></label>}
            <div className="workbench-title second-step"><span className="step-tag">02</span><div><h2>Choose your focus</h2><p>Adjust the extraction before generating.</p></div></div>
            <div className="mode-row" aria-label="Extraction mode">{(['lecture','paper'] as const).map(m=><button type="button" aria-pressed={mode===m} disabled={loading} key={m} onClick={()=>setMode(m)}>{m==='lecture'?'Lecture notes':'Research paper'}</button>)}</div>
            <ModelSelect id="notes-model" value={model} onChange={setModel} disabled={loading}/>
            <p className="privacy-note">Only submit material you are permitted to process. The selected source is sent for AI processing.</p>
            {error&&<p role="alert" className="studio-error"><AlertCircle size={19}/>{error}</p>}
            {loading&&<p role="status" className="studio-notice">Processing your source. Your notes will appear only after a successful server response.</p>}
            <button className="studio-primary full-width" type="submit" disabled={!canSubmit||loading}>{loading?'Preparing study notes…':'Generate study notes'} <ArrowRight size={20}/></button>
          </form>
        </section>
        <aside className="workbench-aside"><div className="paper-preview"><span className="studio-eyebrow">OUTPUT STRUCTURE · ILLUSTRATIVE</span><h2>Your next set<br/>of study notes.</h2><div className="preview-line"><BookOpen size={18}/> Summary<span>01</span></div><div className="preview-line"><FileText size={18}/> Key concepts<span>02</span></div><div className="preview-line"><FlaskConical size={18}/> Formulas<span>03</span></div><div className="preview-line"><HelpCircle size={18}/> Practice questions<span>04</span></div><p>These are the sections the system attempts to produce; content is not generated until you submit a source.</p></div><div className="research-callout"><span className="studio-eyebrow">A DIFFERENT WORKFLOW</span><h2>Explore a research question.</h2><p>Use the separate bounded research workflow for topic-driven investigation.</p><Link href="/research" className="studio-link">Open deep research <ArrowRight size={16}/></Link></div></aside>
      </div>
    </>}
  </main><footer className="studio-footer"><span>StudyDistill · Source-first study tools</span><span>Review all AI-generated outputs.</span></footer></div>
}