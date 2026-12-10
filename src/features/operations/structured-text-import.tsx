import {useRef,useState} from 'react';

const btn='rounded-xl border border-border px-3 py-2 text-xs font-semibold hover:bg-muted disabled:opacity-50';
const primary='rounded-xl bg-foreground px-4 py-2 text-xs font-semibold text-background disabled:opacity-50';
type Props<T>={label:string;template:string;parse:(raw:string)=>T;format:(value:T)=>string;onApply:(value:T)=>void;disabled?:boolean;help?:string};
export function StructuredTextImport<T>({label,template,parse,format,onApply,disabled=false,help}:Props<T>){
 const [open,setOpen]=useState(false),[raw,setRaw]=useState(''),[preview,setPreview]=useState<{raw:string;baseline:string;formatted:string}|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const input=useRef<HTMLTextAreaElement>(null);
 const reset=(value:string)=>{setRaw(value);setPreview(null);setError('');setNotice('')};
 const toggle=()=>{if(disabled)return;if(open){if(raw!==template&&!window.confirm('Discard unapplied structured text?'))return;setOpen(false);reset('')}else{reset(template);setOpen(true)}};
 const copy=async()=>{try{await navigator.clipboard.writeText(template);setNotice('Template copied. Fill it in and paste it back here.');setError('')}catch{if(raw!==template&&!window.confirm('Replace pasted text with the current template?'))return;reset(template);input.current?.focus();input.current?.select();setNotice('Clipboard access unavailable. Copy the selected template manually.')}};
 const validate=()=>{setPreview(null);setError('');setNotice('');try{const parsed=parse(raw);setPreview({raw,baseline:template,formatted:format(parsed)})}catch(e){setError(e instanceof Error?e.message:'Could not parse this template')}};
 const apply=()=>{if(disabled||!preview||preview.raw!==raw)return;if(preview.baseline!==template){setPreview(null);setError('The underlying fields changed. Validate again before applying.');return}try{const parsed=parse(raw);if(format(parsed)!==preview.formatted)throw Error('The import context changed. Validate again.');onApply(parsed);setOpen(false);reset('')}catch(e){setPreview(null);setError(e instanceof Error?e.message:'Could not apply this template')}};
 return <section className="rounded-xl border border-border bg-muted/10 p-3 space-y-3" aria-label={label}>
  <div className="flex flex-wrap items-center justify-between gap-2"><div><h4 className="text-sm font-semibold">{label}</h4><p className="text-xs text-muted-foreground">Paste a standard template instead of filling every field.</p></div><button type="button" className={btn} aria-expanded={open} disabled={disabled} onClick={toggle}>{open?'Close text import':'Paste structured text'}</button></div>
  {open&&<>
   <p className="text-xs text-muted-foreground">Keep each ## heading on its own line. Fill the text beneath it; use one item per line for lists. Keep empty optional headings. For a literal line starting with ## in prose, prefix it with a backslash. Unknown or duplicate headings are rejected. {help}</p>
   <div className="flex flex-wrap gap-2"><button type="button" className={btn} disabled={disabled} onClick={()=>void copy()}>Copy current template</button><button type="button" className={btn} disabled={disabled} onClick={()=>{if(raw===template||window.confirm('Replace pasted text with the current template?'))reset(template)}}>Reset to current fields</button></div>
   <label className="block text-xs font-semibold">Structured text<textarea aria-label="Structured text" ref={input} className="mt-1 w-full resize-y rounded-xl border border-border bg-card p-3 font-mono text-xs leading-relaxed text-foreground" rows={13} maxLength={96000} disabled={disabled} spellCheck={false} value={raw} onChange={e=>reset(e.target.value)}/></label>
   {error&&<p role="alert" className="rounded-lg border border-border p-2 text-xs font-semibold">{error}</p>}{notice&&<p role="status" className="text-xs">{notice}</p>}
   <button type="button" className={primary} disabled={disabled||!raw.trim()} onClick={validate}>Validate &amp; preview</button>
   {preview&&<div className="rounded-xl border border-border bg-card p-3 space-y-3"><h5 className="text-sm font-semibold">Validated field preview</h5><p className="text-xs text-muted-foreground">Review the normalized values. Applying replaces only the fields in this template. Nothing has been saved yet.</p><pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-muted/30 p-3 text-xs">{preview.formatted}</pre><button type="button" className={primary} disabled={disabled||preview.baseline!==template} onClick={apply}>Apply to form</button>{preview.baseline!==template&&<p className="text-xs">Fields changed after preview; validate again.</p>}</div>}
  </>}
 </section>;
}


// Same compact interaction as Campaign Intelligence. Applying only edits local fields.
type CompactProps<T>={label:string;inputLabel:string;placeholder:string;instructions:string;parse:(raw:string)=>T;gaps:(value:T)=>string[];onApply:(value:T)=>void;disabled?:boolean};
export function CompactContentImport<T>({label,inputLabel,placeholder,instructions,parse,gaps,onApply,disabled=false}:CompactProps<T>){
 const [raw,setRaw]=useState(''),[notice,setNotice]=useState(''),[error,setError]=useState('');
 const copy=async()=>{
  try{await navigator.clipboard.writeText(instructions);setError('');setNotice('Instructions and template copied.')}
  catch{setNotice('');setError('Clipboard access failed. Allow clipboard access in your browser and try again.')}
 };
 const apply=()=>{
  if(disabled||!raw.trim())return;
  setError('');setNotice('');
  try{
   const next=parse(raw),missing=gaps(next);
   onApply(next);setRaw('');
   setNotice(missing.length?'Applied to form. Complete: '+missing.join(', ')+'.':'Applied to form. Review or edit the fields before saving or publishing.');
  }catch(e){setError(e instanceof Error?e.message:'Unable to import content.')}
 };
 return <section aria-label={label} className="rounded-xl border border-border bg-muted/10 p-3 space-y-2">
  <div className="flex flex-wrap items-center justify-between gap-2"><div><h4 className="text-sm font-semibold">{label}</h4><p className="text-xs text-muted-foreground">Paste the formatted content. Blank or omitted fields retain existing values.</p></div><button type="button" className={btn} disabled={disabled} onClick={()=>void copy()}>Copy Instructions</button></div>
  <textarea aria-label={inputLabel} className="block w-full h-20 resize-none overflow-auto rounded-xl border border-border bg-card px-3 py-2 text-xs text-foreground" rows={3} placeholder={placeholder} value={raw} disabled={disabled} spellCheck={false} onChange={e=>{setRaw(e.target.value);setNotice('');setError('')}}/>
  <div className="flex flex-wrap items-center justify-between gap-2"><button type="button" className={primary} disabled={disabled||!raw.trim()} onClick={apply}>Apply to fields</button>{raw&&<button type="button" className="text-xs text-muted-foreground" disabled={disabled} onClick={()=>{setRaw('');setError('');setNotice('')}}>Clear</button>}</div>
  {error&&<p role="alert" className="text-xs font-semibold text-rose-700">{error}</p>}{notice&&<p role="status" className="text-xs text-muted-foreground">{notice}</p>}
 </section>;
}
