import test from 'node:test';
import assert from 'node:assert/strict';
import {coeTaskCards,coeStationPages,coeLayout,coeBranchPath,CARD_W,CARD_H} from '../../features/prototype/coe-linear-canvas-model.ts';

const today='2026-12-10';
const row=(id,extra={})=>({campaign_id:id,title:'Campaign '+id,client_name:'Client '+id,client_active:1,status:'ACTIVE',simulation:false,research_id:id+':TASK:LIST-01',research_status:'PENDING',research_owner_id:4,research_owner:'Research owner',research_due:today,mapped_workbooks:0,...extra});
const register=(rows)=>({rows,today,total:rows.length,next:null,viewerUserId:4,canAdmin:false,schedulingV2:true});
const delivery=(id,extra={})=>({id,week:1,status:'PENDING',originalDue:{date:'2026-12-09'},forecastDue:{date:today},actualCompletedAtUtc:null,submissions:[],...extra});
test('only real open campaigns and canonical research deliveries are projected',()=>{
 const research=register([row('initial'),row('done',{research_status:'COMPLETED',mapped_workbooks:2,research_due:'2026-12-08'}),row('v2',{schedule_version:2}),row('closed',{status:'CLOSED'}),row('inactive',{client_active:0}),row('sim',{simulation:true}),row('no-task',{research_id:null})]);
 const schedule={rows:[{title:'V2',clientName:'Client v2',coeName:'Research owner',cycle:{campaignId:'v2',cycleNumber:2,coeId:4,state:'ACTIVE',contactBenchmark:100,deliveries:[delivery('partial',{submissions:[{preparedRows:35},{preparedRows:15}]}),delivery('completed',{status:'COMPLETED',actualCompletedAtUtc:'2026-12-10T20:00:00.000Z',submissions:[{preparedRows:100}]}),delivery('cancelled',{status:'CANCELLED'}),delivery('unscheduled',{forecastDue:null})]}}]};
 const cards=coeTaskCards(research,schedule);
 assert.deepEqual(new Set(cards.map(c=>c.key)),new Set(['initial:TASK:LIST-01','done:TASK:LIST-01','partial','completed','unscheduled']));
 const get=k=>cards.find(c=>c.key===k);
 assert.equal(get('partial').rows,50);assert.equal(get('partial').state,'partial');assert.equal(get('partial').overdue,true);
 assert.equal(get('partial').cycleNumber,2);assert.equal(get('partial').deliveryId,'partial');
 assert.equal(get('completed').date,'2026-12-11');assert.equal(get('completed').dateKind,'completion');assert.equal(get('completed').overdue,false);
 assert.equal(get('unscheduled').date,null);assert.equal(get('done:TASK:LIST-01').workbooks,2);assert.equal(get('done:TASK:LIST-01').rows,null);
});
test('every dated task remains accessible, including high volume on one date',()=>{
 const cards=coeTaskCards(register(Array.from({length:53},(_,i)=>row('a'+i)).concat(Array.from({length:15},(_,i)=>row('b'+i,{research_due:'2026-12-'+String(i+11)})))),null);
 const pages=coeStationPages(cards,today),stations=pages.flat();
 assert.equal(stations.flatMap(s=>s.cards).length,cards.length);assert.equal(new Set(stations.flatMap(s=>s.cards.map(c=>c.key))).size,cards.length);
 assert.equal(stations.filter(s=>s.date===today).length,4);
 assert.ok(pages.every(p=>p.length<=8&&p.flatMap(s=>s.cards).length<=32));
 for(const p of pages){const l=coeLayout(p),floating=l.nodes.flatMap(n=>n.cards);assert.ok(l.rail.startsWith('M '));for(const n of l.nodes)for(const c of n.cards){assert.ok(c.x>=0&&c.x+CARD_W<=l.width);assert.ok(c.y>=0&&c.y+CARD_H<=l.height);assert.ok(coeBranchPath(n,c).startsWith('M '))}for(let i=0;i<floating.length;i++)for(let j=i+1;j<floating.length;j++){const a=floating[i],b=floating[j];assert.ok(a.x+CARD_W<=b.x||b.x+CARD_W<=a.x||a.y+CARD_H<=b.y||b.y+CARD_H<=a.y,'Cards must not overlap')}}
});
test('empty register has a usable Today station',()=>{const pages=coeStationPages([],today);assert.equal(pages.length,1);assert.equal(pages[0][0].date,today);assert.equal(coeLayout(pages[0]).nodes.length,1)});
