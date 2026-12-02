import {Link} from 'react-router-dom'
import {ArrowLeft,ArrowUpRight} from 'lucide-react'
import './story.css'

/** Presentation-only sandbox. It never receives the employee identity or live
 * data. All role switching and edits happen inside a credential-isolated frame. */
export function StoryRoleExplorer(){
 return <main className="prototype-main p2-main og3-main" data-story-section="roles">
  <header className="og3-page-intro"><span className="p2-eyebrow">LYNX STORY / Design review</span><h1>Explore every responsibility.</h1><p>Switch freely between eight employee workspaces and Super Admin. Review targets, work queues, client journeys, performance and management controls with fictional records before approving live integration.</p><div className="og3-hero-links"><Link className="og3-link" to="/story/"><ArrowLeft size={16}/> Back to live Story</Link><a className="og3-link" href="/story-role-preview.html" target="_blank" rel="noopener noreferrer">Full screen preview <ArrowUpRight size={16}/></a></div></header>
  <p className="og3-note">Design review only. All roles are available. Changes in the preview reset on reload and cannot modify real targets, employee records, risk assessments, permissions or workflows.</p>
  <iframe title="Story role experience preview" src="/story-role-preview.html" sandbox="allow-scripts" referrerPolicy="no-referrer" style={{width:'100%',height:'min(720px,65dvh)',minHeight:360,display:'block',scrollMarginTop:80,border:'1px solid var(--og-line)',borderRadius:16,background:'var(--og-paper)'}}/>
 </main>
}
