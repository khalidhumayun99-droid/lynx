import type {ReactNode} from 'react'
import {safeSourceLink} from '../lib/private-records'
import type {PrivateDataState} from '../lib/private-api'

export const control='inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-foreground hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
export const primary='inline-flex min-h-10 items-center justify-center rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
export const panel='space-y-4 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5'
export function SourceState({state,emptyText='No authorized records returned'}:{state:PrivateDataState<unknown>;emptyText?:string}){
 const messages:Record<string,string>={
  disabled:'Private source not loaded. Choose a read action to request access.',
  loading:'Requesting authorized CHUCK records…',
  unauthorized:'Access denied. A valid Cloudflare Access login and client permission are required.',
  empty:emptyText,
  unprocessed:'The archived source is not processed yet; no intelligence conclusion is available.',
  stale:'The source or assessment changed. Refresh the selected record before reviewing.',
  error:'Private intelligence is unavailable or its response could not be verified.',
 }
 if(state.state==='current')return null
 return <p className="rounded-lg border border-dashed border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground" role="status">{messages[state.state]}</p>
}
export function DataCard({title,children}:{title:string;children:ReactNode}){
 return <section className={panel}>
  <h3 className="text-sm font-semibold tracking-tight">{title}</h3>
  {children}
 </section>
}
export function Tag({children}:{children:ReactNode}){
 return <span className="inline-flex max-w-full rounded-md border border-border bg-muted/40 px-2 py-1 text-[11px] font-medium text-muted-foreground">{children}</span>
}
export function SourceUrl({url,label='Open original source'}:{url:unknown;label?:string}){
 const safe=safeSourceLink(url)
 return safe?<a className="text-xs font-medium text-primary underline-offset-2 hover:underline" href={safe} target="_blank" rel="noopener noreferrer nofollow">{label}</a>:
 <span className="text-xs text-muted-foreground">Original link not available</span>
}