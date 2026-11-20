import test from 'node:test'
import assert from 'node:assert/strict'
import {fixedQboChoices,loadQboEditOptions,validateQboReferencePatch} from './qbo-field-options.ts'

function fixture(){
 const queries=[]
 const db={
  prepare(sql){
   const q={sql,values:[],bind(...values){q.values=values;return q},
    async all(){
     queries.push({sql,values:q.values})
     if(sql.includes('FROM client_registry'))return {results:[
      {value:'Alemet',label:'Alemet'},{value:'CMDT',label:'CMDT'}]}
     if(sql.includes('FROM org_people')){
      const role=q.values[0]
      return {results:role==='ATL'?[{value:'Karan P',label:'Karan P'}]:
       [{value:'Pranil P',label:'Pranil P'}]}
     }
     if(sql.includes('FROM qbo_records')){
      return {results:[{value:'Show',n:51},{value:'No Show',n:24}]}
     }
     throw Error('Unexpected query: '+sql)
    },
    async first(){
     queries.push({sql,values:q.values})
     if(sql.includes('FROM client_registry')){
      return q.values[0]==='Alemet'?{client_id:2012}:null
     }
     if(sql.includes('FROM org_people')){
      return {n:(q.values[0]==='Karan P'&&q.values[1]==='ATL')||
       (q.values[0]==='Pranil P'&&q.values[1]==='TL')?1:0}
     }
     throw Error('Unexpected query: '+sql)
    }}
   return q
  }
 }
 return {db,queries}
}
test('QBO choices come from active client registry, unique active staff and bounded live vocabulary',async()=>{
 const f=fixture()
 const r=await loadQboEditOptions(f.db)
 assert.equal(r.ok,true)
 assert.equal(r.readOnly,true)
 assert.deepEqual(r.options.account,[{value:'Alemet',label:'Alemet'},{value:'CMDT',label:'CMDT'}])
 assert.deepEqual(r.options.atl,[{value:'Karan P',label:'Karan P'}])
 assert.deepEqual(r.options.team_lead,[{value:'Pranil P',label:'Pranil P'}])
 assert.deepEqual(r.options.qbo.map(x=>x.value),['Meeting','NDA','RFQ'])
 assert.deepEqual(r.options.is_show.map(x=>x.value),['1','0'])
 assert(f.queries.length>6)
 assert(f.queries.every(x=>/^SELECT /i.test(x.sql)))
 assert(f.queries.some(x=>x.sql.includes('operational_active=1')))
 assert(f.queries.some(x=>x.sql.includes('HAVING COUNT(*)=1')))
 assert(f.queries.every(x=>!x.sql.match(/\\b(UPDATE|DELETE|DROP|INSERT)\\b/i)))
})
test('QBO account reassignment accepts only registered active client keys',async()=>{
 const {db}=fixture()
 assert.deepEqual(await validateQboReferencePatch(db,{account:'Alemet'}),{ok:true})
 assert.equal((await validateQboReferencePatch(db,{account:'Free typed unknown client'})).ok,false)
 assert.equal((await validateQboReferencePatch(db,{account:null})).ok,false)
 assert.equal((await validateQboReferencePatch(db,{account:''})).ok,false)
 assert.deepEqual(await validateQboReferencePatch(db,{prospect_name:'New Prospect'}),{ok:true})
})
test('Employee assignment accepts only one active role-matched identity',async()=>{
 const {db}=fixture()
 assert.equal((await validateQboReferencePatch(db,{atl:'Karan P',team_lead:'Pranil P'})).ok,true)
 assert.equal((await validateQboReferencePatch(db,{atl:'Pranil P'})).ok,false)
 assert.equal((await validateQboReferencePatch(db,{team_lead:'Karan P'})).ok,false)
 assert.equal((await validateQboReferencePatch(db,{atl:null})).ok,true)
})
test('Fixed categorical choices never mix free-text QBO classifications',()=>{
 const opts=fixedQboChoices()
 assert.deepEqual(opts.record_type.map(x=>x.value),['Meeting','NonMeeting'])
 assert(!opts.account)
})
