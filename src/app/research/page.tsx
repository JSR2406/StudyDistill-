'use client'
import { useState, useRef } from 'react'
import { ArrowRight, AlertCircle, FileText, Globe, Terminal, X } from 'lucide-react'
import StudioNav from '../StudioNav'
type SourceMode='none'|'url'|'file'
type RunState='idle'|'running'|'complete'|'failed'|'cancelled'
const providers=[['openrouter','OpenRouter'],['gemini','Gemini'],['openai','OpenAI']]
const validUrl=(value:string)=>{try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password}catch{return false}}
export default function ResearchPage(){
  const [topic,setTopic]=useState('')
  const [provider,setProvider]=useState('openrouter')
  const [sourceMode,setSourceMode]=useState<SourceMode>('none')
  const [sourceUrl,setSourceUrl]=useState('')
  const [file,setFile]=useState<File|null>(null)
  const [state,setState]=useState<RunState>('idle')
  const [logs,setLogs]=useState<string[]>([])
  const [error,setError]=useState<string|null>(null)
  const abort=useRef<AbortController|null>(null)
  const fileInput=useRef<HTMLInputElement>(null)
  const running=state==='running'
  const canStart=!!topic.trim()&&(sourceMode==='none'||sourceMode==='url'&&validUrl(sourceUrl.trim())||sourceMode==='file'&&!!file)
  async function startResearch(){
    if(abort.current||!canStart)return
    const controller=new AbortController();abort.current=controller;setState('running');setError(null);setLogs([])
    try{
      let body: BodyInit;let headers:HeadersInit|undefined
      if(sourceMode==='file'&&file){const fd=new FormData();fd.append('topic',topic);fd.append('provider',provider);fd.append('file',file);body=fd}
      else{headers={'Content-Type':'application/json'};body=JSON.stringify({topic,provider,...(sourceMode==='url'?{url:sourceUrl.trim()}:{})})}
      const response=await fetch('/api/research',{method:'POST',headers,body,signal:controller.signal})
      if(!response.ok){const data=await response.json().catch(()=>null) as {error?:string}|null;throw Error(data?.error||'Research could not be started.')}
      const reader=response.body?.getReader();if(!reader)throw Error('No research stream was returned.')
      const decoder=new TextDecoder();let pending='';let all:string[]=[]
      try{
        while(true){const {done,value}=await reader.read();if(done)break;pending+=decoder.decode(value,{stream:true});const lines=pending.split('\n');pending=lines.pop()||'';all=[...all,...lines.filter(line=>line.trim())];setLogs(all)}
        pending+=decoder.decode();if(pending.trim())all=[...all,pending];setLogs(all)
      }finally{reader.releaseLock()}
      if(controller.signal.aborted){setState('cancelled');return}
      if(all.at(-1)?.trim()==='--- RESEARCH PREVIEW COMPLETE ---'){setState('complete')}
      else{setState('failed');setError('Research ended without a successful completion marker. Review the output or try again.')}
    }catch(e){if(controller.signal.aborted)setState('cancelled');else{setState('failed');setError(e instanceof Error?e.message:'Unexpected research error.')}}
    finally{abort.current=null}
  }
  return <div className="studio-app"><StudioNav active="research"/><main id="workspace" className="studio-wrap">
    <header className="studio-intro"><div><span className="studio-eyebrow">02 / RESEARCH WORKBENCH</span><h1>Ask better<br/><em>research questions.</em></h1></div><p>Start with a focused question and optionally bring a source. The research pipeline streams its actual output while the backend processes the request.</p></header>
    <div className="workbench-grid research-grid"><section className="workbench-card" aria-label="Research setup">
      <form onSubmit={e=>{e.preventDefault();void startResearch()}}>
        <div className="workbench-title"><span className="step-tag">01</span><div><h2>Frame the question</h2><p>Be specific about what you want the report to explore.</p></div></div>
        <label className="studio-label" htmlFor="research-topic">Research topic<textarea id="research-topic" rows={4} maxLength={500} value={topic} onChange={e=>setTopic(e.target.value)} placeholder="How does retrieval grounding affect question-answering quality?" disabled={running}/><small>{topic.length}/500 characters</small></label>
        <div className="workbench-title second-step"><span className="step-tag">02</span><div><h2>Add evidence</h2><p>Optional, but a source can ground the research.</p></div></div>
        <div className="source-tabs" aria-label="Research source type">{([['none','Topic only'],['url','Web link'],['file','Document']] as const).map(([id,label])=><button key={id} type="button" aria-pressed={sourceMode===id} disabled={running} onClick={()=>{setSourceMode(id);setError(null)}}>{label}</button>)}</div>
        {sourceMode==='none'&&<p className="studio-notice"><AlertCircle size={18}/> Topic-only output has no supplied source evidence. Verify any claims before using it.</p>}
        {sourceMode==='url'&&<label htmlFor="research-url" className="studio-label"><Globe size={15}/> Public source URL<input id="research-url" type="url" value={sourceUrl} onChange={e=>setSourceUrl(e.target.value)} placeholder="https://example.com/article-or-pdf" disabled={running}/></label>}
        {sourceMode==='file'&&<div className="drop-zone"><FileText size={26}/><input ref={fileInput} type="file" accept=".pdf,.txt,.md,.csv,.json,.html,.htm,.xml,.rtf,application/pdf,text/*" hidden disabled={running} onChange={e=>{const next=e.target.files?.[0];if(next){if(next.size>20*1024*1024||!next.size){setError('Choose a nonempty file up to 20 MB.');setFile(null)}else{setFile(next);setError(null)}}e.target.value=''}}/>{file&&<strong>{file.name}</strong>}<p>PDF or plain-text document, up to 20 MB</p><div className="studio-inline"><button type="button" className="studio-secondary" disabled={running} onClick={()=>fileInput.current?.click()}>{file?'Replace file':'Choose document'}</button>{file&&<button type="button" className="studio-link" disabled={running} onClick={()=>setFile(null)}><X size={16}/> Remove</button>}</div></div>}
        <label htmlFor="research-provider" className="studio-label">Provider<select id="research-provider" value={provider} onChange={e=>setProvider(e.target.value)} disabled={running}>{providers.map(([id,label])=><option value={id} key={id}>{label}</option>)}</select><small>Provider access depends on host configuration. Research may be disabled.</small></label>
        {error&&<p role="alert" className="studio-error"><AlertCircle size={19}/>{error}</p>}
        <div className="studio-notice"><AlertCircle size={18}/> Research preview does not write or offer report exports. Only submit material you have permission to process.</div>
        <button className="studio-primary full-width" disabled={!canStart||running} type="submit">{running?'Research running…':'Start research'} <ArrowRight size={19}/></button>
        {running&&<button className="studio-secondary full-width" type="button" onClick={()=>abort.current?.abort()}>Cancel request</button>}
      </form>
    </section><aside className="workbench-aside"><section className="pipeline-view" aria-label="Research pipeline">
      <div className="pipeline-header"><span><Terminal size={18}/> Pipeline output</span><strong role="status">{({idle:'Ready',running:'Running',complete:'Preview complete',failed:'Not complete',cancelled:'Cancelled'})[state]}</strong></div>
      {!logs.length?<div className="pipeline-empty"><span className="studio-eyebrow">ACTUAL OUTPUT WILL APPEAR HERE</span><h2>{running?'Waiting for a stream…':'From question to draft.'}</h2><ol><li>Retrieve supplied source (if any)</li><li>Research and analyze</li><li>Prepare a preview</li></ol><p>These are workflow stages, not live progress indicators.</p></div>:<pre className="pipeline-log" aria-label="Research output">{logs.join('\n')}</pre>}
    </section><div className="research-callout"><span className="studio-eyebrow">RESEARCH NOTES</span><h2>Review before citing.</h2><p>Read the source and verify evidence, especially for topic-only research. A complete preview is not proof of independent fact verification.</p></div></aside></div>
  </main><footer className="studio-footer"><span>StudyDistill · Research preview</span><span>Review all AI-generated outputs.</span></footer></div>
}