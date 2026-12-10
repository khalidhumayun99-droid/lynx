/** Plain-text templates use explicit heading boundaries, not AI interpretation.
 * Parsing is local and side-effect free; existing authenticated API validators
 * remain the authority for all writes. */
import {CAMPAIGN_TYPES,CAMPAIGN_ANGLES,emptyBrief,emptyCall,emptyEmailDraft,normalizeBrief,normalizeCall,normalizeEmailDrafts,type Brief,type CallPlaybook,type EmailDrafts} from './campaign-content.ts';
import {validDate,numericId} from './campaign-core.ts';
import {respectsBriefScope,type BriefScope} from './campaign-collaboration.ts';
import type {ScheduleConfig} from './campaign-scheduling-api-v2.ts';

type SectionMap=Map<string,string>;
type Section=readonly [string,string];
const key=(s:string)=>s.trim().toLowerCase();
const MAX_TEXT=96000;
function error(message:string):never{throw Error(message)}
function sections(raw:string,allowed:(name:string)=>boolean,compact=false):SectionMap{
 if(typeof raw!=='string'||raw.length>MAX_TEXT)error('Structured text exceeds the import limit (96,000 characters).');
 let lines=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim().split('\n');
 if(/^```(?:text|markdown|md|plaintext)?\s*$/i.test(lines[0])){
  if(lines.length<3||lines[lines.length-1].trim()!=='```')error('Close the outer code fence before importing.');
  lines=lines.slice(1,-1);
 }
 const plain=compact&&allowed(key(lines.find(l=>l.trim())??''));
 const result:SectionMap=new Map();let heading:string|null=null,body:string[]=[];
 const flush=()=>{if(heading!==null)result.set(heading,body.join('\n').trim());body=[]};
 for(const [i,line] of lines.entries()){
  const h=/^##[ \t]+(.+?)\s*$/.exec(line);
  const label=h?.[1]??(plain&&allowed(key(line))?line.trim():'');
  if(label){
   flush();const name=key(label);
   if(!allowed(name))error('Unknown heading "'+label+'" at line '+(i+1)+'. Use the supplied template.');
   if(result.has(name))error('Duplicate heading "'+label+'".');
   heading=name;
  }else{
   if(compact&&/^#{1,6}(?:[ \t]|$)/.test(line))error('Invalid heading at line '+(i+1)+'. Use exactly ## for field headings.');
   if(heading===null){if(line.trim())error('Start with a template heading (## Field). Remove extra instructions.');}
   else body.push((compact&&(/^\\+#{1,6}(?:[ \t]|$)/.test(line)||plain&&line.startsWith('\\')&&allowed(key(line.slice(1))))||/^\\+##(?:[ \t]|$)/.test(line))?line.slice(1):line);
  }
 }
 flush();if(!result.size)error('No template fields found.');return result;
}
const get=(m:SectionMap,label:string)=>{const k=key(label);if(!m.has(k))error('Missing heading "## '+label+'". Copy the template again.');return m.get(k)!};
const render=(entries:readonly Section[])=>entries.map(([label,value])=>'## '+label+'\n'+value.replace(/^\\*##(?:[ \t]|$)/gm,line=>'\\'+line)).join('\n\n');
const listText=(v:string[])=>v.map(x=>'- '+x).join('\n');
const list=(v:string)=>v.split('\n').map(s=>s.trim().replace(/^-\s+/, '').trim()).filter(Boolean);
const oneLine=(v:string,label:string)=>v.includes('\n')?error(label+' must be on one line.'):v;
const choice=<T extends string>(v:string,values:readonly T[],label:string):T=>{
 const match=values.find(x=>x===v.trim().toUpperCase());
 return match===undefined?error(label+' must be '+values.join(' / ')+'.'):match;
};
function integer(v:string,min:number,max:number,label:string){
 if(!/^\d+$/.test(v)||!Number.isSafeInteger(Number(v))||Number(v)<min||Number(v)>max)error(label+' must be a whole number from '+min+' to '+max+'.');
 return Number(v);
}
const optionalCount=(v:string,label:string)=>v===''?null:integer(v,0,1000000,label);
const objectiveLabels=['Campaign type','Campaign angle','Execution month','Campaign slot','Previous campaign','Objective','Hypothesis','Company target','Contact target','QBO target','Minimum run days'] as const;
const targetingLabels=['Product / capability','Industry','Sub-industry','Geography','Company type','Company size','Applications','Buyer functions','Designations','Qualification criteria','Exclusions','Client instructions','Reference companies','Direct targets','Excluded companies'] as const;
const briefLabels=(scope:BriefScope)=>scope==='objective'?objectiveLabels:scope==='targeting'?targetingLabels:[...objectiveLabels,...targetingLabels];
const allowedLabels=(labels:readonly string[])=>{const names=new Set(labels.map(key));return (name:string)=>names.has(name)};
const referenceList=(b:Brief,purpose:Brief['references'][number]['purpose'])=>listText(b.references.filter(r=>r.purpose===purpose).map(r=>r.name));
function briefEntries(b:Brief,scope:BriefScope):Section[]{
 const entries:Section[]=[
  ['Campaign type',b.type],['Campaign angle',b.angle],['Execution month',b.executionMonth],['Campaign slot',b.slot===null?'':String(b.slot)],['Previous campaign',b.previousCampaignId],
  ['Objective',b.objective],['Hypothesis',b.hypothesis],['Company target',b.targetCompanies===null?'':String(b.targetCompanies)],['Contact target',b.targetContacts===null?'':String(b.targetContacts)],['QBO target',b.targetQbos===null?'':String(b.targetQbos)],['Minimum run days',String(b.minimumRunDays)],
  ['Product / capability',listText(b.products)],['Industry',listText(b.industries)],['Sub-industry',listText(b.subIndustries)],['Geography',listText(b.geographies)],['Company type',listText(b.companyTypes)],['Company size',b.companySize],['Applications',listText(b.applications)],['Buyer functions',listText(b.buyerFunctions)],['Designations',listText(b.designations)],['Qualification criteria',b.qualification],['Exclusions',b.exclusions],['Client instructions',b.clientInstructions],
  ['Reference companies',referenceList(b,'REFERENCE')],['Direct targets',referenceList(b,'DIRECT_TARGET')],['Excluded companies',referenceList(b,'EXCLUSION')]
 ];
 const allowed=allowedLabels(briefLabels(scope));return entries.filter(([name])=>allowed(key(name)));
}
function readBrief(m:SectionMap,base:Brief,scope:BriefScope):Brief{
 const g=(s:string)=>get(m,s),next:Brief={...base};
 if(scope!=='targeting')Object.assign(next,{
  type:choice(g('Campaign type'),CAMPAIGN_TYPES,'Campaign type'),angle:choice(g('Campaign angle'),CAMPAIGN_ANGLES,'Campaign angle'),
  executionMonth:oneLine(g('Execution month'),'Execution month'),slot:g('Campaign slot')===''?null:integer(g('Campaign slot'),1,2,'Campaign slot') as 1|2,previousCampaignId:oneLine(g('Previous campaign'),'Previous campaign'),
  objective:g('Objective'),hypothesis:g('Hypothesis'),targetCompanies:optionalCount(g('Company target'),'Company target'),targetContacts:optionalCount(g('Contact target'),'Contact target'),targetQbos:optionalCount(g('QBO target'),'QBO target'),minimumRunDays:integer(g('Minimum run days'),1,366,'Minimum run days')
 });
 if(scope!=='objective')Object.assign(next,{
  products:list(g('Product / capability')),industries:list(g('Industry')),subIndustries:list(g('Sub-industry')),geographies:list(g('Geography')),companyTypes:list(g('Company type')),companySize:oneLine(g('Company size'),'Company size'),applications:list(g('Applications')),buyerFunctions:list(g('Buyer functions')),designations:list(g('Designations')),
  qualification:g('Qualification criteria'),exclusions:g('Exclusions'),clientInstructions:g('Client instructions'),
  references:[...list(g('Reference companies')).map(name=>({name,purpose:'REFERENCE'})),...list(g('Direct targets')).map(name=>({name,purpose:'DIRECT_TARGET'})),...list(g('Excluded companies')).map(name=>({name,purpose:'EXCLUSION'}))]
 });
 const clean=normalizeBrief(next);
 if(!respectsBriefScope(base,clean,scope))error('The import would change a different responsibility. Refresh the brief.');
 return clean;
}
export function briefTemplate(b:Brief,scope:BriefScope='all'){return render(briefEntries(b,scope))}
export function importBrief(raw:string,base:Brief,scope:BriefScope='all',plannedLaunch?:string|null){
 const value=readBrief(sections(raw,allowedLabels(briefLabels(scope))),base,scope);
 if(plannedLaunch&&value.executionMonth!==plannedLaunch.slice(0,7))error('Execution month must match the recorded planned launch.');
 return value;
}
const callLabels=['Opening statement','Value proposition','Discovery questions','Call to action','Gatekeeper approach','Voicemail','Restrictions','Additional instructions'] as const;
const callPair=/^(objection|response) ([1-9]\d*)$/;
export function callTemplate(c:CallPlaybook){
 const pairs=c.objections.length?c.objections:[{objection:'',response:''}];
 return render([
  ['Opening statement',c.opening],['Value proposition',c.valueProposition],['Discovery questions',listText(c.discoveryQuestions)],
  ...pairs.flatMap((o,i):Section[]=>[['Objection '+(i+1),o.objection],['Response '+(i+1),o.response]]),
  ['Call to action',c.callToAction],['Gatekeeper approach',c.gatekeeper],['Voicemail',c.voicemail],['Restrictions',c.restrictions],['Additional instructions',c.additionalInstructions]
 ]);
}
function numbered(m:SectionMap,pattern:RegExp,limit:number,label:string):number[]{
 const ids=[...new Set([...m.keys()].flatMap(k=>{const match=pattern.exec(k);return match?[Number(match[2])]:[]}))].sort((a,b)=>a-b);
 if(ids.some((n,i)=>n!==i+1||n>limit))error(label+' must be consecutively numbered from 1 to '+limit+'.');
 return ids;
}
export function importCall(raw:string):CallPlaybook{
 const allowed=allowedLabels(callLabels),m=sections(raw,name=>allowed(name)||callPair.test(name));
 const ids=numbered(m,callPair,30,'Objections'),g=(s:string)=>get(m,s);
 const objections=ids.map(i=>({objection:g('Objection '+i),response:g('Response '+i)})).filter(o=>o.objection||o.response);
 const c:CallPlaybook={...emptyCall(),opening:g('Opening statement'),valueProposition:g('Value proposition'),discoveryQuestions:list(g('Discovery questions')),objections,callToAction:g('Call to action'),gatekeeper:g('Gatekeeper approach'),voicemail:g('Voicemail'),restrictions:g('Restrictions'),additionalInstructions:g('Additional instructions')};
 return normalizeCall(c,true);
}
const emailField=/^(email) ([1-9]\d*) (type|subject|body|additional instructions)$/;
export function emailTemplate(value:EmailDrafts){
 return render((value.drafts.length?value.drafts:[emptyEmailDraft()]).flatMap((d,i):Section[]=>{
  const name='Email '+(i+1)+' ';return [[name+'Type',d.type],[name+'Subject',d.subject],[name+'Body',d.body],[name+'Additional instructions',d.instructions]];
 }));
}
export function importEmails(raw:string):EmailDrafts{
 const m=sections(raw,name=>emailField.test(name)),ids=numbered(m,emailField,20,'Email drafts');
 return normalizeEmailDrafts({drafts:ids.map(i=>{const p='Email '+i+' ';return {type:oneLine(get(m,p+'Type'),'Email type'),subject:oneLine(get(m,p+'Subject'),'Email subject'),body:get(m,p+'Body'),instructions:get(m,p+'Additional instructions')}})},true);
}
export type CreationTemplate={clientId:number;name:string;launchDate:string;brief:Brief;schedule:ScheduleConfig|null};
export type CreationImportContext={clients:readonly {client_id:number;client_name:string}[];lockedClientId:number|null;schedulingEnabled:boolean;today:string;maxWeeks:number};
const creationLabels=['Client','Campaign name','Planned launch','Weekly scheduling','Duration in weeks','Research start','Priority'] as const;
export function creationTemplate(v:CreationTemplate){
 return render([
  ['Client',v.clientId?String(v.clientId):''],['Campaign name',v.name],['Planned launch',v.launchDate],['Weekly scheduling',v.schedule?'YES':'NO'],
  ['Duration in weeks',v.schedule?String(v.schedule.durationWeeks):''],['Research start',v.schedule?.researchStartDate??''],['Priority',v.schedule?.priority??''],...briefEntries(v.brief,'all')
 ]);
}
export function importCreation(raw:string,context:CreationImportContext):CreationTemplate{
 const m=sections(raw,allowedLabels([...creationLabels,...briefLabels('all')])),g=(s:string)=>get(m,s);
 const client=oneLine(g('Client'),'Client'),matches=context.clients.filter(c=>/^\d+$/.test(client)?c.client_id===Number(client):c.client_name.trim().toLowerCase()===client.toLowerCase());
 if(matches.length!==1||!numericId(matches[0].client_id))error('Client must be an exact unique name or ID from the available client list.');
 const clientId=matches[0].client_id;
 if(context.lockedClientId!==null&&context.lockedClientId!==clientId)error('The pasted client does not match the selected client.');
 const name=oneLine(g('Campaign name'),'Campaign name'),launchDate=g('Planned launch');
 if(name.length<3||name.length>160)error('Campaign name must contain 3–160 characters.');
 if(!validDate(launchDate))error('Planned launch must be a valid YYYY-MM-DD date.');
 const brief=readBrief(m,emptyBrief(launchDate.slice(0,7)),'all');
 if(brief.executionMonth!==launchDate.slice(0,7))error('Execution month must match planned launch.');
 if(!brief.objective||!brief.hypothesis)error('Objective and hypothesis are required for full campaign import.');
 if(brief.previousCampaignId&&!brief.previousCampaignId.startsWith(clientId+'-'))error('Previous campaign must belong to the selected client.');
 const weekly=choice(g('Weekly scheduling'),['YES','NO'] as const,'Weekly scheduling'),weeks=g('Duration in weeks'),start=g('Research start'),priority=g('Priority');
 let schedule:ScheduleConfig|null=null;
 if(weekly==='YES'){
  if(!context.schedulingEnabled)error('Weekly scheduling is not enabled for this workspace.');
  if(!validDate(start)||start<context.today)error('Research start must be a valid date from today onwards.');
  schedule={durationWeeks:integer(weeks,1,context.maxWeeks,'Duration in weeks'),researchStartDate:start,priority:choice(priority,['NORMAL','URGENT'] as const,'Priority')};
 }else if(weeks||start||priority)error('Clear the scheduling fields when Weekly scheduling is NO.');
 return {clientId,name,launchDate,brief,schedule};
}


// Compact copy-instructions imports use the current content contracts. Missing/blank
// fields preserve the draft; publishing still uses the original server validators.
const fence=String.fromCharCode(96).repeat(3);
const commonInstructions=[
 'Use only the supplied campaign information and script or email copy. Do not research, invent claims, change technical facts, remove explicit restrictions, or add unsupported promises.',
 'Preserve the actual wording and meaning of supplied copy, personalization placeholders and client instructions. Format only the relevant content.',
 'Return one plain-text code block using the exact ## headings and order in the template. Omit unavailable optional fields. Leave missing required fields blank and report gaps outside the code block.',
 'For a literal line beginning with # inside a field, prefix it with a backslash so it is not interpreted as a heading. Do not include administrative fields or extra commentary in the code block.'
];
export const CALL_PLAYBOOK_INSTRUCTIONS=[
 'LYNX — Calling Playbook Formatting Instructions',
 ...commonInstructions,
 'Opening statement (required): introduction and the reason for calling; retain the spoken script.',
 'Value proposition (required): relevant benefits and product/capability talking points.',
 'Discovery questions (required): one question per hyphen bullet, including supplied qualification questions. Do not invent questions.',
 'Objection handling (optional): repeat Objection 1 / Response 1, Objection 2 / Response 2, and so on, consecutively, up to 30 complete pairs. Keep each response paired with its objection.',
 'Call to action (required): the requested next step.',
 'Gatekeeper approach and Voicemail (optional): the supplied spoken scripts.',
 'Restrictions (optional): explicit restrictions only.',
 'Additional instructions (optional): follow-up instructions and other supplied calling guidance; do not copy unrelated campaign data.',
 'Keep headings in template order; no extra headings. Omitted and blank fields leave existing draft values unchanged.',
 fence+'text\n'+callTemplate(emptyCall())+'\n'+fence
].join('\n\n');
export const EMAIL_DRAFTS_INSTRUCTIONS=[
 'LYNX — Email Draft Formatting Instructions',
 ...commonInstructions,
 'Each draft has Email 1 Type (optional), Email 1 Subject (required), Email 1 Body (required), and Email 1 Additional instructions (optional). Preserve the full body and subject; type and subject are single-line values.',
 'Repeat the four headings as Email 2, Email 3, and so on for each supplied email, consecutively from 1, up to 20 drafts. Do not invent a sequence, send schedule, or new drafts.',
 'Keep headings in template order; no extra headings. Omitted and blank fields leave existing draft values unchanged. Review the actual form before submitting.',
 fence+'text\n'+emailTemplate({drafts:[emptyEmailDraft()]})+'\n'+fence
].join('\n\n');

const compactMap=(raw:string,allowed:(name:string)=>boolean,order:(name:string)=>number)=>{
 const m=sections(raw,allowed,true);let last=-1;
 for(const name of m.keys()){const rank=order(name);if(rank<0||rank<=last)error('Headings are out of order. Follow the supplied template.');last=rank;}
 if(![...m.values()].some(v=>v.trim()))error('No populated content fields found.');
 return m;
};
const callOrder=[...callLabels.slice(0,3),...Array.from({length:30},(_,i)=>['Objection '+(i+1),'Response '+(i+1)]).flat(),...callLabels.slice(3)].map(key);
const compactQuestions=(raw:string)=>raw.split('\n').filter(line=>line.trim()).map(line=>{
 const match=/^[-•][ \t]+(.+)$/.exec(line.trim());if(!match)error('Discovery questions must use one hyphen or bullet per line.');return match[1].trim();
});
export function callImportGaps(c:CallPlaybook):string[]{
 return [!c.opening.trim()?'Opening statement':'',!c.valueProposition.trim()?'Value proposition':'',!c.discoveryQuestions.some(q=>q.trim())?'Discovery questions':'',!c.callToAction.trim()?'Call to action':''].filter(Boolean);
}
export function importCompactCall(raw:string,base:CallPlaybook):CallPlaybook{
 const allowed=allowedLabels(callLabels),m=compactMap(raw,name=>allowed(name)||callPair.test(name),name=>callOrder.indexOf(name));
 const ids=numbered(m,callPair,30,'Objections'),g=(label:string)=>m.get(key(label))??'';
 const next:CallPlaybook={...base,objections:base.objections.map(o=>({...o}))};
 for(const [label,k] of [['Opening statement','opening'],['Value proposition','valueProposition'],['Call to action','callToAction'],['Gatekeeper approach','gatekeeper'],['Voicemail','voicemail'],['Restrictions','restrictions'],['Additional instructions','additionalInstructions']] as const){
  if(g(label))next[k]=g(label);
 }
 if(g('Discovery questions'))next.discoveryQuestions=compactQuestions(g('Discovery questions'));
 for(const i of ids){
  const objection=g('Objection '+i),response=g('Response '+i);
  if(!objection&&!response)continue;
  if(!objection||!response)error('Objection '+i+' and Response '+i+' must both be populated.');
  if(i>next.objections.length+1)error('Complete earlier objection pairs first.');
  next.objections[i-1]={objection,response};
 }
 return normalizeCall({...next,discoveryQuestions:next.discoveryQuestions.filter(q=>q.trim()),objections:next.objections.filter(o=>o.objection.trim()||o.response.trim())},false);
}
const emailFields=['type','subject','body','additional instructions'];
export function emailImportGaps(value:EmailDrafts):string[]{
 return value.drafts.flatMap((d,i)=>[!d.subject.trim()?'Email '+(i+1)+' subject':'',!d.body.trim()?'Email '+(i+1)+' body':''].filter(Boolean));
}
export function importCompactEmails(raw:string,base:EmailDrafts):EmailDrafts{
 const m=compactMap(raw,name=>emailField.test(name),name=>{
  const match=emailField.exec(name);return match&&Number(match[2])<=20?(Number(match[2])-1)*4+emailFields.indexOf(match[3]):-1;
 });
 const ids=numbered(m,emailField,20,'Email drafts'),next:EmailDrafts={drafts:base.drafts.map(d=>({...d}))};
 for(const i of ids){
  const p='Email '+i+' ',g=(s:string)=>m.get(key(p+s))??'';
  if(!emailFields.some(f=>g(f)))continue;
  if(i>next.drafts.length+1)error('Complete earlier email drafts first.');
  const d={...(next.drafts[i-1]??emptyEmailDraft())};
  if(g('Type'))d.type=oneLine(g('Type'),'Email type');
  if(g('Subject'))d.subject=oneLine(g('Subject'),'Email subject');
  if(g('Body'))d.body=g('Body');
  if(g('Additional instructions'))d.instructions=g('Additional instructions');
  next.drafts[i-1]=d;
 }
 return normalizeEmailDrafts(next,false);
}
