// Shared, JSON-only authoring contract. No executable HTML, new table or AI.
import {validDate,isPortfolioManager} from './campaign-core.ts';
export const CAMPAIGN_TYPES=['NEW','RETAINED','REFINED'] as const;
export const CAMPAIGN_ANGLES=['INDUSTRY','PRODUCT','TRIGGER','EVENT'] as const;
export const REFERENCE_PURPOSES=['REFERENCE','DIRECT_TARGET','EXCLUSION'] as const;
export const SCRIPT_KINDS=['CALL_PLAYBOOK','EMAIL_SEQUENCE'] as const;
export type ScriptKind=typeof SCRIPT_KINDS[number];
export const EMAIL_PURPOSES=['INTRODUCTION','FOLLOW_UP','VALUE_PROPOSITION','CLOSING','CUSTOM'] as const;
export const SEQUENCE_OBJECTIVES=['MEETING','INTRODUCTION','NDA','RFQ','OTHER'] as const;
export const PERSONALIZATION=['first_name','company_name','job_title','client_name','sender_name'] as const;
export type ReferenceCompany={name:string;purpose:typeof REFERENCE_PURPOSES[number]};
export type Brief={
 type:typeof CAMPAIGN_TYPES[number]|'';angle:typeof CAMPAIGN_ANGLES[number]|'';
 executionMonth:string;slot:1|2|null;previousCampaignId:string;
 objective:string;hypothesis:string;products:string[];industries:string[];subIndustries:string[];
 geographies:string[];companyTypes:string[];companySize:string;applications:string[];
 buyerFunctions:string[];designations:string[];qualification:string;exclusions:string;
 clientInstructions:string;references:ReferenceCompany[];
 targetCompanies:number|null;targetContacts:number|null;targetQbos:number|null;minimumRunDays:number;
};
export type CallPlaybook={
 opening:string;valueProposition:string;discoveryQuestions:string[];
 objections:{objection:string;response:string}[];callToAction:string;
 gatekeeper:string;voicemail:string;restrictions:string;additionalInstructions:string;
};
export type EmailStep={purpose:typeof EMAIL_PURPOSES[number];dayOffset:number;subject:string;body:string;thread:'NEW'|'REPLY';callToAction:string;supportingMaterial:string};
export type EmailSequence={name:string;persona:string;objective:typeof SEQUENCE_OBJECTIVES[number];emails:EmailStep[]};
export type EmailDraft={type:string;subject:string;body:string;instructions:string};
export type EmailDrafts={drafts:EmailDraft[]};
export type ScriptContent=CallPlaybook|EmailSequence|EmailDrafts;
export const emptyBrief=(month=''):Brief=>({type:'',angle:'',executionMonth:month,slot:null,previousCampaignId:'',
 objective:'',hypothesis:'',products:[],industries:[],subIndustries:[],geographies:[],companyTypes:[],companySize:'',applications:[],
 buyerFunctions:[],designations:[],qualification:'',exclusions:'',clientInstructions:'',references:[],
 targetCompanies:null,targetContacts:null,targetQbos:null,minimumRunDays:21});
export const emptyCall=():CallPlaybook=>({opening:'',valueProposition:'',discoveryQuestions:[],objections:[],callToAction:'',gatekeeper:'',voicemail:'',restrictions:'',additionalInstructions:''});
export const emptyEmailStep=():EmailStep=>({purpose:'INTRODUCTION',dayOffset:0,subject:'',body:'',thread:'NEW',callToAction:'',supportingMaterial:''});
export const emptyEmail=():EmailSequence=>({name:'',persona:'',objective:'MEETING',emails:[emptyEmailStep()]});
function invalid(field:string):never{throw Error('Invalid or incomplete '+field)}
function obj(value:unknown,keys:readonly string[],field:string):Record<string,unknown>{
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!keys.includes(k))||keys.some(k=>!Object.hasOwn(value,k)))invalid(field);
 return value as Record<string,unknown>;
}
function str(v:unknown,max:number,field:string,required=false):string{
 if(typeof v!=='string'||v.length>max||(required&&!v.trim()))invalid(field);
 return v.trim();
}
function choice<T extends string>(v:unknown,choices:readonly T[],field:string):T{
 if(typeof v!=='string'||!choices.includes(v as T))invalid(field);return v as T;
}
function arr(v:unknown,max:number,field:string):unknown[]{
 if(!Array.isArray(v)||v.length>max)invalid(field);return v;
}
function list(v:unknown,field:string,max=30,maxChars=240):string[]{
 return [...new Set(arr(v,max,field).map(x=>str(x,maxChars,field,true)))];
}
function integer(v:unknown,min:number,max:number,field:string):number{
 if(typeof v!=='number'||!Number.isSafeInteger(v)||v<min||v>max)invalid(field);return v;
}
const target=(v:unknown,k:string)=>v===null?null:integer(v,0,1000000,k);
function size(v:unknown,max:number,field:string){if(JSON.stringify(v).length>max)invalid(field+' total length')}
export function normalizeBrief(value:unknown):Brief{
 const b=obj(value,Object.keys(emptyBrief()),'Campaign Brief');
 const type=choice(b.type,CAMPAIGN_TYPES,'campaign type'),angle=choice(b.angle,CAMPAIGN_ANGLES,'campaign angle');
 const executionMonth=str(b.executionMonth,7,'execution month',true);
 if(!/^\d{4}-\d{2}$/.test(executionMonth)||!validDate(executionMonth+'-01'))invalid('execution month');
 const previousCampaignId=str(b.previousCampaignId,80,'previous campaign');
 if(type!=='NEW'&&!previousCampaignId)invalid('previous campaign for retained/refined strategy');
 if(type==='NEW'&&previousCampaignId)invalid('previous campaign for a new strategy');
 if(previousCampaignId&&!/^\d+-\d{2}-\d{2}-\d{4}(?:-\d{2})?$/.test(previousCampaignId))invalid('previous campaign ID');
 const refs=arr(b.references,30,'reference companies').map(x=>{
  const r=obj(x,['name','purpose'],'reference company');
  return {name:str(r.name,240,'reference company',true),purpose:choice(r.purpose,REFERENCE_PURPOSES,'reference purpose')};
 });
 if(new Set(refs.map(r=>r.name.toLowerCase())).size!==refs.length)invalid('duplicate reference company');
 const normalized:Brief={type,angle,executionMonth,slot:integer(b.slot,1,2,'campaign slot') as 1|2,previousCampaignId,
  objective:str(b.objective,2000,'objective'),hypothesis:str(b.hypothesis,4000,'hypothesis'),
  products:list(b.products,'products'),industries:list(b.industries,'industries'),subIndustries:list(b.subIndustries,'sub-industries'),
  geographies:list(b.geographies,'geographies'),companyTypes:list(b.companyTypes,'company types'),companySize:str(b.companySize,240,'company size'),
  applications:list(b.applications,'applications'),buyerFunctions:list(b.buyerFunctions,'buyer functions'),designations:list(b.designations,'designations'),
  qualification:str(b.qualification,3000,'qualification'),exclusions:str(b.exclusions,3000,'exclusions'),
  clientInstructions:str(b.clientInstructions,3000,'client instructions'),references:refs,
  targetCompanies:target(b.targetCompanies,'company target'),targetContacts:target(b.targetContacts,'contact target'),targetQbos:target(b.targetQbos,'QBO target'),
  minimumRunDays:integer(b.minimumRunDays,1,366,'minimum run days')};
 size(normalized,24000,'Campaign Brief');return normalized;
}
export function legacyBrief(payload:Record<string,unknown>,launchDate:string):Brief{
 const s=(v:unknown)=>typeof v==='string'?v:'';
 return {...emptyBrief(launchDate.slice(0,7)),objective:s(payload.objective),hypothesis:s(payload.hypothesis),
  industries:s(payload.industry)?[s(payload.industry)]:[],geographies:s(payload.geography)?[s(payload.geography)]:[]};
}
export function normalizeCall(value:unknown,publish:boolean):CallPlaybook{
 const c=obj(value,Object.keys(emptyCall()),'Calling Playbook');
 const result:CallPlaybook={
  opening:str(c.opening,4000,'opening',publish),valueProposition:str(c.valueProposition,4000,'value proposition',publish),
  discoveryQuestions:list(c.discoveryQuestions,'discovery questions',40,1000),
  objections:arr(c.objections,30,'objections').map(x=>{const o=obj(x,['objection','response'],'objection');return {objection:str(o.objection,1000,'objection',true),response:str(o.response,2500,'response',true)}}),
  callToAction:str(c.callToAction,3000,'call to action',publish),gatekeeper:str(c.gatekeeper,3000,'gatekeeper'),
  voicemail:str(c.voicemail,3000,'voicemail'),restrictions:str(c.restrictions,3000,'restrictions'),
  additionalInstructions:str(c.additionalInstructions,3000,'additional instructions')};
 if(publish&&!result.discoveryQuestions.length)invalid('discovery questions');
 size(result,24000,'Calling Playbook');return result;
}
export function validatePlaceholders(s:string){
 const rest=s.replace(/\{\{([^{}]*)\}\}/g,(_,key:string)=>{
  if(!PERSONALIZATION.includes(key as typeof PERSONALIZATION[number]))invalid('personalization placeholder '+key.slice(0,80));return '';
 });
 if(rest.includes('{{')||rest.includes('}}'))invalid('personalization placeholder syntax');
}
export function normalizeEmail(value:unknown,publish:boolean):EmailSequence{
 const e=obj(value,Object.keys(emptyEmail()),'Email Sequence');
 const emails=arr(e.emails,20,'emails').map((x,i)=>{
  const r=obj(x,Object.keys(emptyEmailStep()),'email step');
  const step:EmailStep={purpose:choice(r.purpose,EMAIL_PURPOSES,'email purpose'),dayOffset:integer(r.dayOffset,0,366,'email day'),
   subject:str(r.subject,300,'email subject'),body:str(r.body,8000,'email body',publish),thread:choice(r.thread,['NEW','REPLY'] as const,'thread behavior'),
   callToAction:str(r.callToAction,1500,'email call to action'),supportingMaterial:str(r.supportingMaterial,1000,'supporting material')};
  if(i===0&&step.thread!=='NEW')invalid('first email thread');
  if(publish){if(step.thread==='NEW'&&!step.subject)invalid('email subject');validatePlaceholders(step.subject);validatePlaceholders(step.body);}
  return step;
 });
 if(!emails.length||emails.some((x,i)=>i>0&&x.dayOffset<emails[i-1].dayOffset))invalid('email order');
 const result:EmailSequence={name:str(e.name,160,'sequence name',publish),persona:str(e.persona,500,'persona'),objective:choice(e.objective,SEQUENCE_OBJECTIVES,'sequence objective'),emails};
 size(result,24000,'Email Sequence');return result;
}
export function normalizeScript(kind:ScriptKind,value:unknown,publish:boolean):ScriptContent{
 return kind==='CALL_PLAYBOOK'?normalizeCall(value,publish):value&&typeof value==='object'&&Object.hasOwn(value,'drafts')?normalizeEmailDrafts(value,publish):normalizeEmail(value,publish);
}

/** Called only after server-side verified active employee authentication.
 * Recorded campaign ownership is sufficient for brief/email, even when the
 * client directory does not contain a PM relationship. ATL authority is separate.
 */
export function contentAuthorPermissions(input:{activeClient:boolean;closed:boolean;role:string;actorId:number;ownerId:number|null;eligibleCreator:boolean;uniqueAssignedAtl:boolean}){
 if(!input.activeClient||input.closed)return {brief:false,call:false,email:false};
 const admin=input.role==='super_admin';
 const owner=input.eligibleCreator&&input.actorId===input.ownerId;
 return {brief:admin||isPortfolioManager(input.role)||owner,email:admin||isPortfolioManager(input.role)||owner,call:admin||isPortfolioManager(input.role)||(input.role==='atl'&&input.uniqueAssignedAtl)};
}

export const emptyEmailDraft=():EmailDraft=>({type:'',subject:'',body:'',instructions:''});
export const emptyEmailDrafts=():EmailDrafts=>({drafts:[emptyEmailDraft()]});
/** Historical sequence revisions stay unchanged. A new revision is content-only. */
export function emailDraftsFromStored(value:EmailDrafts|EmailSequence):EmailDrafts{
 if('drafts' in value)return {drafts:value.drafts.map(d=>({...d}))};
 return {drafts:value.emails.map(e=>({type:e.purpose,subject:e.subject,body:e.body,instructions:[e.callToAction?'CTA: '+e.callToAction:'',e.supportingMaterial?'Reference: '+e.supportingMaterial:'',value.persona?'Legacy persona: '+value.persona:''].filter(Boolean).join('\n')}))};
}
export function normalizeEmailDrafts(value:unknown,submit:boolean):EmailDrafts{
 const e=obj(value,['drafts'],'Email Drafts');
 const drafts=arr(e.drafts,20,'email drafts').map(x=>{
  const d=obj(x,['type','subject','body','instructions'],'email draft');
  return {type:str(d.type,160,'email type'),subject:str(d.subject,300,'email subject',submit),body:str(d.body,8000,'email body',submit),instructions:str(d.instructions,4000,'additional instructions')};
 });
 if(!drafts.length)invalid('email drafts');
 const result={drafts};size(result,24000,'Email Drafts');return result;
}
