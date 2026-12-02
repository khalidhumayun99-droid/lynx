import {lazy,Suspense} from 'react'
import {Link,useLocation} from 'react-router-dom'
import {ArrowLeft,ArrowUpRight} from 'lucide-react'
import {useOgShell} from '@/features/lynx-og/shell'
import {toolForPath,canOpenStoryTool,type StoryTool} from './story-workbench-catalog.ts'
import './story-workbench.css'
const PmWorkspace=lazy(()=>import('../pm-workspace/page').then(m=>({default:m.PmWorkspacePage})))
/** PM table is the actual shared React component, not a rewritten register.
 * Other native pages run at their exact path in a same-origin frame so
 * route-specific controls, nested routes, auth gates and native code stay intact. */
export function NativeWorkbench({tool}:{tool:StoryTool}){
 const shell=useOgShell(),allowed=canOpenStoryTool(tool,shell?.identity,shell?.destinations||[])
 if(!allowed)return <div className="swb-empty">The signed-in identity does not have the native tool's access. Role exploration does not change authorization.</div>
 if(tool.key==='pm')return <div className="swb-native" data-story-native="pm"><Suspense fallback={<div role="status" className="swb-empty">Loading original PM register…</div>}><PmWorkspace/></Suspense></div>
 return <iframe className="swb-native-frame" title={tool.title+' — original operational tool'} src={tool.path} loading="lazy" referrerPolicy="same-origin"/>
}
export function StoryWorkbenchToolPage(){
 const {pathname}=useLocation(),t=toolForPath(pathname),shell=useOgShell()
 if(!t)return <main className="prototype-main p2-main og3-main"><h1>Tool unavailable.</h1><Link to="/story/work">Return to Work</Link></main>
 const allowed=canOpenStoryTool(t,shell?.identity,shell?.destinations||[])
 return <><header className="swb-tool-header"><div><span className="p2-eyebrow">LYNX Story / {t.chapter} / Workbench</span><h1>{t.title}</h1><p>{t.description}</p></div><div><Link className="og3-link" to={'/story/'+t.chapter.toLowerCase()}><ArrowLeft size={15}/> Back to {t.chapter}</Link>{allowed&&<a className="og3-link" href={t.path} target="_blank" rel="noopener noreferrer">Open original LYNX <ArrowUpRight size={15}/></a>}</div></header><NativeWorkbench tool={t}/></>
}
