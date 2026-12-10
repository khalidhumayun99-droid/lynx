import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyBrief,normalizeBrief,BRIEF_LIST_LIMIT} from './campaign-content.ts';
import {CAMPAIGN_INTELLIGENCE_INSTRUCTIONS,CAMPAIGN_INTELLIGENCE_TEMPLATE,campaignIntelligenceGaps,importCampaignIntelligence} from './campaign-intelligence-import.ts';

const blank=()=>({name:'',brief:{...emptyBrief(),type:'NEW'}});
const raw='# Campaign Identity\n## Campaign name\nMachine Shop\n## Campaign angle\n\n# Campaign Strategy\n## Objective\nOriginal objective.\n## Hypothesis\nOriginal hypothesis.\n# Targeting Intelligence\n## Target Market\n### Industry\n- Industrial electronics\n## Capability & Application Fit\n### Product / capability\n- Optical measurement systems';
const complete=raw.replace('## Campaign angle\n','## Campaign angle\nINDUSTRY\n');

test('frozen instructions include the exact 22-field template without administrative fields',()=>{
 assert.ok(CAMPAIGN_INTELLIGENCE_INSTRUCTIONS.includes(CAMPAIGN_INTELLIGENCE_TEMPLATE));
 const headings=CAMPAIGN_INTELLIGENCE_TEMPLATE.split('\n').filter(Boolean);
 const depth=s=>s.match(/^#+/)[0].length;
 assert.equal(headings.filter((h,i)=>i===headings.length-1||depth(headings[i+1])<=depth(h)).length,22);
 assert.deepEqual(campaignIntelligenceGaps(blank()),['Campaign name','Campaign angle','Objective','Hypothesis','Industry','Product / capability']);
 assert.doesNotMatch(CAMPAIGN_INTELLIGENCE_TEMPLATE,/Campaign slot|Planned launch|Execution month|Supporting intelligence|^## Client$/m);
 assert.throws(()=>importCampaignIntelligence(CAMPAIGN_INTELLIGENCE_TEMPLATE,blank()),/No populated/);
});

test('optional data stays blank and missing angle is never inferred',()=>{
 const b=importCampaignIntelligence(raw,blank());
 assert.deepEqual(campaignIntelligenceGaps(b),['Campaign angle']);
 assert.equal(b.brief.angle,'');
 assert.equal(b.brief.targetQbos,null);
 assert.equal(b.brief.qualification,'');
 assert.equal(b.brief.exclusions,'');
 assert.deepEqual(b.brief.geographies,[]);
 assert.equal(b.brief.executionMonth,'');
 assert.equal(b.brief.slot,null);
 assert.equal(normalizeBrief({...b.brief,angle:'INDUSTRY',executionMonth:'2026-12'}).slot,null);
});

test('fenced text and rendered plain headings import long lists without dropping entries',()=>{
 const apps=Array.from({length:35},(_,i)=>'Application '+(i+1)+'.');
 const text=complete+'\n### Applications\n'+apps.map(s=>'• '+s).join('\n');
 const fence=String.fromCharCode(96).repeat(3);
 for(const s of [text,fence+'text\n'+text+'\n'+fence,text.replace(/^#{1,3} /gm,'').replace(/\n/g,'\r\n')]){
  const result=importCampaignIntelligence(s,blank());
  assert.deepEqual(result.brief.applications,apps);
  assert.deepEqual(campaignIntelligenceGaps(result),[]);
 }
});

test('omitted and empty fields preserve manual values and independent reference categories',()=>{
 const base={name:'Existing name',brief:{...blank().brief,executionMonth:'2026-12',angle:'PRODUCT',targetQbos:42,geographies:['United States'],companySize:'100 employees',references:[{name:'Direct A',purpose:'DIRECT_TARGET'},{name:'Exclude B',purpose:'EXCLUSION'}]}};
 const old=structuredClone(base);
 const result=importCampaignIntelligence(raw.replace('# Targeting Intelligence','# Performance Targets\n## Company target\n0\n## QBO target\n\n# Targeting Intelligence')+'\n# Company Intelligence\n## Reference companies\n- Reference C',base);
 assert.equal(result.brief.angle,'PRODUCT');
 assert.equal(result.brief.executionMonth,'2026-12');
 assert.equal(result.brief.targetCompanies,0);
 assert.equal(result.brief.targetQbos,42);
 assert.deepEqual(result.brief.geographies,['United States']);
 assert.equal(result.brief.companySize,'100 employees');
 assert.deepEqual(result.brief.references,[...base.brief.references,{name:'Reference C',purpose:'REFERENCE'}]);
 assert.deepEqual(base,old);
});

test('invalid input fails explicitly without partially mutating the current brief',()=>{
 const base=blank(),old=structuredClone(base);
 const cases=[
 [complete+'\n# Unknown section','Unknown heading'],
 [complete+'\n### Product / capability\n- Other','Duplicate heading'],
 [complete.replace('## Campaign name','### Campaign name'),'Incorrect heading level'],
 [complete.replace('## Target Market\n',''),'Missing parent'],
 [complete.replace('INDUSTRY','OTHER'),'Campaign angle must'],
 [complete.replace('- Industrial electronics','Industrial electronics'),'one item per line'],
 [complete.replace('# Targeting Intelligence','# Performance Targets\n## QBO target\n2.5\n# Targeting Intelligence'),'whole number'],
 [complete+'\n### Applications\n'+Array.from({length:BRIEF_LIST_LIMIT+1},(_,i)=>'- Item '+i).join('\n'),'applications'],
 ];
 for(const [input,issue] of cases)assert.throws(()=>importCampaignIntelligence(input,base),new RegExp(issue,'i'));
 assert.deepEqual(base,old);
});
