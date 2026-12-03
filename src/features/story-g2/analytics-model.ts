/** Pure chart model; counts are derived exclusively from verified read projections. */
import {dayOffset,periodRange,validRange,type Range} from '../prototype/story-simple-model.ts'
export type DailyPoint={day:string;value:number}
export type BarItem={label:string;value:number|null;target?:number|null}
export type ComparisonChoice='month'|'last'|'selected'
export const daysIn=(r:Range)=>Math.round((Date.parse(r.to)-Date.parse(r.from))/86400000)+1
export function previousRange(r:Range):Range{const to=dayOffset(r.from,-1);return {from:dayOffset(to,1-daysIn(r)),to}}
export function comparisonPair(choice:ComparisonChoice,selected:Range,today:string){
 if(choice==='selected')return validRange(selected)&&selected.to<=today?{current:selected,previous:previousRange(selected)}:null
 const current=periodRange(choice==='month'?'month':'lastMonth',today)
 return {current,previous:periodRange('lastMonth',current.from)}
}
export function expandDaily(raw:unknown,r:Range):DailyPoint[]|null{
 if(!validRange(r)||!Array.isArray(raw))return null
 const m=new Map<string,number>()
 for(const x of raw){if(!x||typeof x.day!=='string'||!validRange({from:x.day,to:x.day})||x.day<r.from||x.day>r.to||!Number.isSafeInteger(x.total)||x.total<0||m.has(x.day))return null;m.set(x.day,x.total)}
 return Array.from({length:daysIn(r)},(_,i)=>{const day=dayOffset(r.from,i);return {day,value:m.get(day)??0}})
}
export function recordDaily<T>(records:readonly T[],r:Range,date:(row:T)=>unknown):DailyPoint[]{
 if(!validRange(r))return []
 const m=new Map<string,number>()
 for(const row of records){const day=date(row);if(typeof day==='string'&&day>=r.from&&day<=r.to&&validRange({from:day,to:day}))m.set(day,(m.get(day)??0)+1)}
 return expandDaily([...m].map(([day,total])=>({day,total})),r)??[]
}
export const sumDaily=(points:readonly DailyPoint[])=>points.reduce((n,p)=>n+p.value,0)
export function matchedComparison(a:readonly DailyPoint[],b:readonly DailyPoint[]){const elapsed=Math.min(a.length,b.length),current=sumDaily(a.slice(0,elapsed)),previous=sumDaily(b.slice(0,elapsed));return {elapsed,current,previous,change:previous>0?Math.round((current-previous)/previous*1000)/10:null}}
export function plotSeries(points:readonly DailyPoint[],cumulative:boolean){let running=0;const p=points.map((v,i)=>{running+=v.value;return {...v,index:i+1,value:cumulative?running:v.value}});return cumulative&&p.length?[{day:'',index:0,value:0},...p]:p}
export function countLabels<T>(rows:readonly T[],label:(r:T)=>unknown):BarItem[]{const m=new Map<string,number>();for(const r of rows){const v=label(r),k=v===null||v===undefined||v===''?'Not recorded':String(v);m.set(k,(m.get(k)??0)+1)}return [...m].map(([label,value])=>({label,value})).sort((a,b)=>b.value-a.value||a.label.localeCompare(b.label))}
export function sumLabels<T>(rows:readonly T[],label:(r:T)=>string,value:(r:T)=>number|null):BarItem[]{const m=new Map<string,number|null>();for(const r of rows){const k=label(r),v=value(r),old=m.get(k);m.set(k,v===null||old===null?null:(old??0)+v)}return [...m].map(([label,value])=>({label,value})).sort((a,b)=>(b.value??-1)-(a.value??-1)||a.label.localeCompare(b.label))}
