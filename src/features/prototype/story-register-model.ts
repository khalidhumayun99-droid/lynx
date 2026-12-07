import {blend,contrast} from '../lynx-og/theme.ts'

export type StatusTone='positive'|'negative'|'waiting'|'progress'|'decision'|'neutral'
export const statusSeeds:Record<StatusTone,string>={positive:'#668e73',negative:'#b7797e',waiting:'#ad9361',progress:'#758eaf',decision:'#9784b3',neutral:'#92969b'}
const fields:Record<string,Partial<Record<StatusTone,readonly string[]>>>={
 approval:{positive:['approved'],negative:['rejected'],waiting:['pending','pending / unverified','pending approval','awaiting approval'],decision:['pm will decide']},
 outcome:{positive:['show','attended','completed'],negative:['no show','no-show','cancelled','canceled'],waiting:['pending','pending / other','awaiting outcome'],progress:['rescheduled']},
 invite:{positive:['accepted','yes'],negative:['declined','rejected'],waiting:['not accepted','pending','awaiting acceptance']},
 confirmation:{positive:['confirmed','accepted','yes'],negative:['declined','rejected'],waiting:['not confirmed','not accepted','pending','awaiting confirmation']},
 call:{positive:['confirmed','yes'],negative:['declined','cannot attend'],waiting:['not confirmed','no','pending','awaiting confirmation']},
 invited:{positive:['yes','invited'],decision:['pm will decide'],neutral:['no','not invited']},
 last_followup:{positive:['confirmed'],negative:['declined','declined / cannot attend','cannot attend'],waiting:['dnp / no answer','no answer','dnp','callback requested'],progress:['reschedule requested','rescheduled']},
 followup_state:{positive:['confirmed','completed'],negative:['cancelled','canceled','declined','exhausted','overdue'],waiting:['pending','due today','awaiting confirmation','callback requested'],progress:['upcoming callback','scheduled','in progress','rescheduled'],decision:['escalated','review required']}
}
const normalized=(value:unknown)=>typeof value==='string'?value.trim().toLowerCase().replaceAll('_',' ').replace(/\s+/g,' '):''
export function meetingStatusTone(field:string,value:unknown):StatusTone|null{
 const map=fields[field==='sdr_update'?'last_followup':field],v=normalized(value)
 if(!map||!v)return null
 for(const [tone,labels] of Object.entries(map))if(labels.includes(v))return tone as StatusTone
 return 'neutral'
}
/** Blend against the actual OG paper surface; preserve semantic hues independently of the accent. */
export function semanticPalette(paper:string,text:string,dark:boolean){
 const colors={} as Record<StatusTone,{backgroundColor:string;color:string;borderColor:string}>
 for(const [tone,seed] of Object.entries(statusSeeds) as [StatusTone,string][]){
  let weight=dark?.18:.10
  let bg=blend(paper,seed,weight)
  const ink=contrast('#ffffff',paper)>contrast('#000000',paper)?'#ffffff':'#000000'
  while(contrast(ink,bg)<4.6&&weight>.01){weight-=.01;bg=blend(paper,seed,weight)}
  let fg=blend(text,seed,.28)
  for(let i=0;i<100&&contrast(fg,bg)<4.6;i++)fg=blend(fg,ink,.08)
  if(contrast(fg,bg)<4.5)fg=contrast('#ffffff',bg)>=contrast('#000000',bg)?'#ffffff':'#000000'
  colors[tone]={backgroundColor:bg,color:fg,borderColor:blend(paper,seed,dark?.32:.24)}
 }
 return colors
}
export type RegisterLayout={order:string[];hidden:string[];widths:Record<string,number>}
export function normalizeRegisterLayout(keys:readonly string[],initialHidden:readonly string[],raw:unknown):RegisterLayout{
 const p=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw as Partial<RegisterLayout>:{}
 const allowed=new Set(keys)
 const valid=(x:unknown)=>typeof x==='string'&&allowed.has(x)
 const order=[...new Set((Array.isArray(p.order)?p.order:[]).filter(valid))]
 for(const key of keys)if(!order.includes(key))order.push(key)
 const hidden=[...new Set((Array.isArray(p.hidden)?p.hidden:initialHidden).filter(k=>valid(k)&&k!==keys[0]))]
 const widths:Record<string,number>={}
 for(const key of keys){const n=p.widths?.[key];if(typeof n==='number'&&Number.isFinite(n))widths[key]=Math.max(80,Math.min(460,n))}
 return {order,hidden,widths}
}
export function moveRegisterColumn(order:readonly string[],from:string,to:string):string[]{
 const next=[...order],i=next.indexOf(from),j=next.indexOf(to)
 if(i<0||j<0||i===j)return next
 next.splice(i,1);next.splice(j,0,from)
 return next
}

// Preserve the saved order, widths and visibility of existing columns when
// a register adds default-visible fields. Apply only on first migration.
export function extendRegisterLayout(keys:readonly string[],initialHidden:readonly string[],raw:unknown,added:readonly string[],after:string):RegisterLayout{
 const prior=normalizeRegisterLayout(keys.filter(k=>!added.includes(k)),initialHidden,raw)
 const order=[...prior.order]
 const index=order.indexOf(after)
 order.splice(index<0?order.length:index+1,0,...added.filter(k=>keys.includes(k)))
 return normalizeRegisterLayout(keys,initialHidden,{...prior,order})
}
