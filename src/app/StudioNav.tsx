import Link from 'next/link'
export default function StudioNav({ active }: { active: 'notes' | 'research' }) {
  return <header className="studio-nav"><a href="#workspace" className="skip-link">Skip to workspace</a><div className="studio-nav-inner">
    <Link href="/" className="studio-brand"><img src="/icon.svg" alt="" width="38" height="38"/><span>StudyDistill<small>RESEARCH & STUDY STUDIO</small></span></Link>
    <nav aria-label="Workspace"><Link href="/" aria-current={active==='notes'?'page':undefined}>Study notes</Link><Link href="/research" aria-current={active==='research'?'page':undefined}>Deep research</Link></nav>
  </div></header>
}