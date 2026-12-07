import {useEffect,useRef,useState,type ReactNode,type PointerEvent as RPointerEvent} from 'react';
import {Maximize,Minimize} from 'lucide-react';

const MIN=240,MAX=1200;
const clamp=(height:number)=>Math.round(Math.max(MIN,Math.min(MAX,height)));
const keyFor=(key:string)=>'lynx.canvas.height.'+key;
function readHeight(key:string):number|null{
 try{const raw=localStorage.getItem(keyFor(key));if(raw===null)return null;const n=Number(raw);return Number.isFinite(n)&&n>=MIN&&n<=MAX?clamp(n):null}catch{return null}
}
function saveHeight(key:string,height:number|null){
 try{if(height===null)localStorage.removeItem(keyFor(key));else localStorage.setItem(keyFor(key),String(height))}catch{/* local preference storage may be unavailable */}
}
type Props={preferenceKey:string;desktopDefault:number;mobileDefault:number;mobileBreakpoint?:number;boardClassName?:string;toolbar:ReactNode;children:ReactNode};
export function ResizableCanvas({preferenceKey,desktopDefault,mobileDefault,mobileBreakpoint=760,boardClassName='',toolbar,children}:Props){
 const query='(max-width:'+mobileBreakpoint+'px)';
 const [mobile,setMobile]=useState(()=>typeof window!=='undefined'&&window.matchMedia(query).matches);
 const [saved,setSaved]=useState<number|null>(()=>readHeight(preferenceKey));
 const [dragging,setDragging]=useState(false),[nativeFull,setNativeFull]=useState(false),[focusMode,setFocusMode]=useState(false);
 const frame=useRef<HTMLDivElement>(null),expandButton=useRef<HTMLButtonElement>(null);
 const drag=useRef<{id:number;startY:number;startHeight:number;value:number}|null>(null);
 const defaultHeight=mobile?mobileDefault:desktopDefault,compactHeight=Math.round(defaultHeight/1.3);
 const height=saved??defaultHeight,expanded=nativeFull||focusMode;
 const preset=saved===null?'comfortable':height===compactHeight?'compact':height===620?'large':height===800?'extra':'custom';
 useEffect(()=>{const mq=window.matchMedia(query);const sync=()=>setMobile(mq.matches);sync();mq.addEventListener('change',sync);return()=>mq.removeEventListener('change',sync)},[query]);
 useEffect(()=>{const sync=()=>setNativeFull(document.fullscreenElement===frame.current);document.addEventListener('fullscreenchange',sync);return()=>document.removeEventListener('fullscreenchange',sync)},[]);
 useEffect(()=>{
  if(!focusMode)return;
  const previous=document.body.style.overflow;document.body.style.overflow='hidden';expandButton.current?.focus();
  const keys=(e:KeyboardEvent)=>{
   if(e.key==='Escape'){e.preventDefault();setFocusMode(false);return}
   if(e.key!=='Tab'||!frame.current)return;
   const items=Array.from(frame.current.querySelectorAll<HTMLElement>('button:not([disabled]),select:not([disabled]),input:not([disabled]),a[href],[tabindex="0"]')).filter(el=>el.getClientRects().length>0);
   if(!items.length)return;
   const first=items[0],last=items[items.length-1],active=document.activeElement;
   if(!frame.current.contains(active)||(e.shiftKey&&active===first)||(!e.shiftKey&&active===last)){e.preventDefault();(e.shiftKey?last:first).focus()}
  };
  document.addEventListener('keydown',keys);
  return()=>{document.body.style.overflow=previous;document.removeEventListener('keydown',keys);expandButton.current?.focus()}
 },[focusMode]);
 const change=(value:number|null)=>{const n=value===null?null:clamp(value);setSaved(n);saveHeight(preferenceKey,n)};
 const toggleExpand=async()=>{
  if(nativeFull){await document.exitFullscreen().catch(()=>{});return}
  if(focusMode){setFocusMode(false);return}
  if(frame.current?.requestFullscreen&&document.fullscreenEnabled){try{await frame.current.requestFullscreen();return}catch{/* use in-page focus mode */}}
  setFocusMode(true);
 };
 const start=(e:RPointerEvent<HTMLDivElement>)=>{
  if(expanded||e.button!==0||drag.current)return;
  e.preventDefault();e.currentTarget.focus();e.currentTarget.setPointerCapture(e.pointerId);
  drag.current={id:e.pointerId,startY:e.clientY,startHeight:height,value:height};setDragging(true);
 };
 const move=(e:RPointerEvent<HTMLDivElement>)=>{
  const d=drag.current;if(!d||d.id!==e.pointerId)return;
  d.value=clamp(d.startHeight+e.clientY-d.startY);setSaved(d.value);
 };
 const end=(e:RPointerEvent<HTMLDivElement>)=>{
  const d=drag.current;if(!d||d.id!==e.pointerId)return;
  drag.current=null;setDragging(false);change(d.value);
  if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
 };
 return <div className="ic-resizable" ref={frame} data-focus={focusMode} role={focusMode?'dialog':undefined} aria-modal={focusMode||undefined} aria-label={focusMode?'Expanded canvas':undefined}>
  <div className="ic-size-toolbar">{toolbar}<div className="ic-size-controls" role="group" aria-label="Canvas sizing"><span>Height</span><select aria-label="Canvas height" value={preset} disabled={expanded} onChange={e=>{const v=e.target.value;change(v==='comfortable'?null:v==='compact'?compactHeight:v==='large'?620:800)}}><option value="compact">Compact</option><option value="comfortable">Comfortable</option><option value="large">Large</option><option value="extra">Extra large</option><option value="custom" disabled>Custom</option></select><button ref={expandButton} type="button" title={expanded?'Exit full screen':'Expand canvas'} aria-label={expanded?'Exit full screen':'Expand canvas'} aria-pressed={expanded} onClick={()=>void toggleExpand()}>{expanded?<Minimize size={16}/>:<Maximize size={16}/>}</button></div></div>
  <div className={'ic-board '+boardClassName} style={{height}}>{children}</div>
  <div className="ic-resize-handle" tabIndex={expanded?-1:0} role="separator" aria-orientation="horizontal" aria-label="Resize canvas height" aria-valuemin={MIN} aria-valuemax={MAX} aria-valuenow={height} aria-valuetext={height+' pixels'} data-dragging={dragging} onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} onKeyDown={e=>{if(expanded||!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;e.preventDefault();change(e.key==='Home'?MIN:e.key==='End'?MAX:height+(e.key==='ArrowDown'?20:-20))}}><span className="ic-resize-grip" aria-hidden="true"><i/><i/></span><span>Drag to resize canvas</span><span className="ic-height-value">{height} px</span></div>
 </div>;
}
