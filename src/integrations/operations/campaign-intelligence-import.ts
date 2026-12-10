/** Creation-only, deterministic import. Administrative fields remain in the form.
 * This is intentionally separate from the older responsibility-scoped document imports. */
import {CAMPAIGN_ANGLES,normalizeBrief,type Brief} from './campaign-content.ts';

const outline=[
 [1,'Campaign Identity'],[2,'Campaign name'],[2,'Campaign angle'],
 [1,'Campaign Strategy'],[2,'Objective'],[2,'Hypothesis'],
 [1,'Performance Targets'],[2,'Company target'],[2,'Contact target'],[2,'QBO target'],
 [1,'Targeting Intelligence'],
 [2,'Target Market'],[3,'Industry'],[3,'Sub-industry'],
 [2,'Capability & Application Fit'],[3,'Product / capability'],[3,'Applications'],
 [2,'Ideal Company Profile (ICP)'],[3,'Geography'],[3,'Company type'],[3,'Company size'],
 [2,'Target Buyers'],[3,'Buyer functions'],[3,'Designations'],
 [2,'Prospect Selection Rules'],[3,'Qualification criteria'],[3,'Exclusions'],
 [1,'Company Intelligence'],[2,'Reference companies'],[2,'Direct targets'],[2,'Excluded companies'],
 [1,'Additional Instructions'],[2,'Client instructions']
] as const;
const group=(index:number)=>index+1<outline.length&&outline[index+1][0]>outline[index][0];
export const CAMPAIGN_INTELLIGENCE_TEMPLATE=outline.map(([depth,label])=>'#'.repeat(depth)+' '+label).join('\n\n');

/** Frozen user-approved formatting prompt. No AI execution occurs in LYNX. */
export const CAMPAIGN_INTELLIGENCE_INSTRUCTIONS=[
 'LYNX — Campaign Brief Formatting Instructions',
 '## Task',
 'Extract and organize the supplied campaign information into the template below. Produce a concise, actionable campaign brief, not a comprehensive intelligence report.',
 '## Rules',
 '- Use only the information supplied by the user.',
 '- Do not research, invent, enhance, reinterpret or modify information.',
 '- Preserve original terminology, facts, numerical values, restrictions and strategic intent.',
 '- Extract only information relevant to the specified fields.',
 '- Avoid repetition, unnecessary explanations and unrelated context.',
 '- Preserve the distinction between mandatory requirements, preferences and recommendations.',
 '- Do not convert company types, buyer preferences or recommended targeting characteristics into mandatory qualification criteria.',
 '- Exclude historical performance, pipeline activity, email sequences, calling scripts, objection handling and unrelated recommendations.',
 '- Omit unavailable optional fields. Never invent information to fill them.',
 '## Field requirements',
 'Campaign name (Mandatory): Short campaign title, preferably 3–12 words.',
 'Campaign angle (Mandatory): One explicitly supplied value: INDUSTRY, PRODUCT, TRIGGER or EVENT.',
 'Objective (Mandatory): Concise paragraph explaining the commercial objective. Preferably 1–3 sentences.',
 'Hypothesis (Mandatory): Concise paragraph explaining the relationship between the client’s offering and the market opportunity. Preferably 2–5 sentences.',
 'Company target: Whole number only.',
 'Contact target: Whole number only.',
 'QBO target: Whole number only.',
 'Industry (Mandatory): Bulleted list of industry names.',
 'Sub-industry: Bulleted list of specific market segment names.',
 'Product / capability (Mandatory): Bulleted list of relevant client products, services or capability names.',
 'Applications: Bulleted list of relevant products, components, assemblies or applications.',
 'Geography: Bulleted list of country, state or region names.',
 'Company type: Bulleted list of company categories or business models.',
 'Company size: Short text containing explicitly supplied size criteria.',
 'Buyer functions: Bulleted list of department or business function names.',
 'Designations: Bulleted list of job titles only.',
 'Qualification criteria: Bulleted list containing one prospect selection condition per bullet.',
 'Exclusions: Bulleted list containing one restriction per bullet.',
 'Reference companies: Bulleted list of company names or domains supplied as examples.',
 'Direct targets: Bulleted list of companies explicitly identified for targeting.',
 'Excluded companies: Bulleted list of companies or domains prohibited from targeting.',
 'Client instructions: Concise paragraphs or bullet points containing explicit campaign-specific client instructions.',
 'Only the six marked fields are mandatory. All other fields are optional.',
 '## Output requirements',
 '- Return the answer inside a single plain-text code block.',
 '- Preserve the exact heading names, hierarchy and order shown below, including literal #, ## and ### markers.',
 '- For list-based fields, use one item per line, starting with a hyphen and space. Do not use decorative bullets or descriptions in name-based lists.',
 '- Retain important technical limitations, targeting priorities and conditions within the relevant qualification criteria or client instructions.',
 '- Do not repeat information across fields unless necessary to preserve an explicit condition, priority or restriction.',
 '- Do not shorten necessary information merely to meet the recommended sentence or word count.',
 '- Omit empty optional fields and sections.',
 '- If mandatory information is missing or conflicting, leave the corresponding field blank and report the issue outside the code block.',
 '- Do not include administrative information, scheduling details or additional commentary.',
 '## Exact output template',
 '~~~text\n'+CAMPAIGN_INTELLIGENCE_TEMPLATE+'\n~~~',
 'Before returning the answer, verify that every field contains only its intended information, that no supplied facts have been altered, and that no unsupported information has been introduced.',
 'Prioritize relevance, accuracy and brevity over completeness.'
].join('\n\n').replace('~~~text\n',String.fromCharCode(96).repeat(3)+'text\n').replace('\n~~~','\n'+String.fromCharCode(96).repeat(3));

export type CampaignIntelligence={name:string;brief:Brief};
const mandatory=['Campaign name','Campaign angle','Objective','Hypothesis','Industry','Product / capability'] as const;
export function campaignIntelligenceGaps({name,brief}:CampaignIntelligence):string[]{
 const complete=[name.trim().length>=3&&name.trim().length<=160,CAMPAIGN_ANGLES.some(v=>v===brief.angle),!!brief.objective.trim(),!!brief.hypothesis.trim(),brief.industries.some(v=>!!v.trim()),brief.products.some(v=>!!v.trim())];
 return mandatory.filter((_,i)=>!complete[i]);
}
function fail(message:string):never{throw Error(message)}
const indexByLabel=new Map(outline.map(([,label],i)=>[label.toLowerCase(),i]));
function readSections(raw:string){
 if(typeof raw!=='string'||raw.length>96000)fail('Campaign intelligence exceeds the 96,000-character paste limit. No content was imported.');
 let lines=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim().split('\n');
 const fence=String.fromCharCode(96).repeat(3);
 if(lines[0]===fence||new RegExp('^'+fence+'(?:text|plaintext|markdown|md)$','i').test(lines[0])){
  if(lines.at(-1)!==fence)fail('Copy only the complete plain-text code block, including its closing fence.');
  lines=lines.slice(1,-1);
 }
 const first=lines.find(l=>l.trim())?.trim()??'';
 const plain=first.toLowerCase()==='campaign identity'||first.toLowerCase()==='campaign strategy'||first.toLowerCase()==='performance targets'||first.toLowerCase()==='targeting intelligence'||first.toLowerCase()==='company intelligence'||first.toLowerCase()==='additional instructions';
 if(!plain&&!/^#[ \t]+/.test(first))fail('Paste the campaign brief using the headings from Copy Instructions. Do not paste the instructions themselves.');
 const values=new Map<string,string>(),seen=new Set<number>(),parents:number[]=[];
 let previous=-1,current=-1,body:string[]=[];
 const flush=()=>{
  if(current<0){if(body.some(l=>l.trim()))fail('Unexpected text before a template heading.');}
  else if(group(current)){if(body.some(l=>l.trim()))fail('Unexpected text under '+outline[current][1]+'. Use a field heading.');}
  else values.set(outline[current][1],body.join('\n').trim());
  body=[];
 };
 for(const [lineNo,line] of lines.entries()){
  const h=/^(#{1,6})[ \t]+(.+?)\s*$/.exec(line.trim());
  const idx=h?indexByLabel.get(h[2].toLowerCase()):plain?outline.findIndex(([,label])=>label===line.trim()):undefined;
  const headingIndex=idx===-1?undefined:idx;
  if(h||headingIndex!==undefined){
   flush();
   if(headingIndex===undefined)fail('Unknown heading at line '+(lineNo+1)+': '+h![2]);
   const [depth,label]=outline[headingIndex];
   if(h&&h[1].length!==depth)fail('Incorrect heading level for '+label+'.');
   if(seen.has(headingIndex))fail('Duplicate heading: '+label+'.');
   if(headingIndex<=previous)fail('Heading out of order: '+label+'.');
   let parent=headingIndex-1;
   while(parent>=0&&outline[parent][0]>=depth)parent--;
   if(depth>1&&(parents[depth-2]!==parent||!seen.has(parent)))fail('Missing parent heading for '+label+'.');
   parents.length=depth-1;parents[depth-1]=headingIndex;
   seen.add(headingIndex);previous=headingIndex;current=headingIndex;
  }else body.push(line);
 }
 flush();
 if(!values.size)fail('No campaign fields found.');
 return values;
}
function list(value:string,label:string){
 return value.split('\n').filter(l=>l.trim()).map(line=>{
  const item=/^[-•][ \t]+(.+)$/.exec(line.trim());
  if(!item||!item[1].trim())fail(label+' must contain one item per line, starting with "- " or "• ".');
  return item[1].trim();
 });
}
function oneLine(value:string,label:string){if(value.includes('\n'))fail(label+' must be a single line.');return value}
function integer(value:string,label:string){
 if(!/^\d+$/.test(value)||!Number.isSafeInteger(Number(value))||Number(value)>1000000)fail(label+' must be a whole number from 0 to 1000000.');
 return Number(value);
}
/** Blank or omitted fields preserve current values, including each reference category.
 * Missing mandatory intelligence can be filled in the form before creation. */
export function importCampaignIntelligence(raw:string,base:CampaignIntelligence):CampaignIntelligence{
 const m=readSections(raw),next:Brief={...base.brief},get=(label:string)=>m.get(label)||'';
 if(![...m.values()].some(Boolean))fail('No populated campaign fields found.');
 const name=get('Campaign name')?oneLine(get('Campaign name'),'Campaign name'):base.name;
 if(name&&(name.trim().length<3||name.trim().length>160))fail('Campaign name must contain 3–160 characters.');
 if(get('Campaign angle')){
  const angle=oneLine(get('Campaign angle'),'Campaign angle').toUpperCase();
  if(!CAMPAIGN_ANGLES.some(a=>a===angle))fail('Campaign angle must be INDUSTRY, PRODUCT, TRIGGER or EVENT.');
  next.angle=angle as Brief['angle'];
 }
 for(const [label,k] of [['Objective','objective'],['Hypothesis','hypothesis'],['Qualification criteria','qualification'],['Exclusions','exclusions'],['Client instructions','clientInstructions']] as const)if(get(label))next[k]=get(label);
 for(const [label,k] of [['Company target','targetCompanies'],['Contact target','targetContacts'],['QBO target','targetQbos']] as const)if(get(label))next[k]=integer(get(label),label);
 for(const [label,k] of [['Industry','industries'],['Sub-industry','subIndustries'],['Product / capability','products'],['Applications','applications'],['Geography','geographies'],['Company type','companyTypes'],['Buyer functions','buyerFunctions'],['Designations','designations']] as const)if(get(label))next[k]=list(get(label),label);
 if(get('Company size'))next.companySize=oneLine(get('Company size'),'Company size');
 for(const [label,purpose] of [['Reference companies','REFERENCE'],['Direct targets','DIRECT_TARGET'],['Excluded companies','EXCLUSION']] as const)if(get(label))next.references=[...next.references.filter(r=>r.purpose!==purpose),...list(get(label),label).map(name=>({name,purpose}))];
 return {name,brief:normalizeBrief(next,true)};
}
