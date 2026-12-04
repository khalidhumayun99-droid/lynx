import test from 'node:test'
import assert from 'node:assert/strict'
import {appearancePalette,DEFAULT_APPEARANCE,contrast} from '../../features/lynx-og/theme.ts'
import {meetingStatusTone,semanticPalette,normalizeRegisterLayout,moveRegisterColumn} from '../../features/prototype/story-register-model.ts'

test('semantic status is scoped to the actual field and leaves unknown values neutral',()=>{
 assert.equal(meetingStatusTone('approval','Approved'),'positive')
 assert.equal(meetingStatusTone('outcome','No Show'),'negative')
 assert.equal(meetingStatusTone('outcome','Rescheduled'),'progress')
 assert.equal(meetingStatusTone('invite','Not accepted'),'waiting')
 assert.equal(meetingStatusTone('last_followup','NO_ANSWER'),'waiting')
 assert.equal(meetingStatusTone('invited','PM Will Decide'),'decision')
 assert.equal(meetingStatusTone('outcome','Accepted'),'neutral')
 assert.equal(meetingStatusTone('company','Approved'),null)
 assert.equal(meetingStatusTone('outcome',null),null)
})
test('adaptive semantic text maintains AA across OG levels and accent choices',()=>{
 for(let darkness=0;darkness<=100;darkness+=10)for(const accent of ['#4055bb','#774b8a','#146c70','#a24d3d','#426b3d','#ffffff','#000000','#ff0000','#00ff00','#ffff00'])for(const tint of [4,13,26]){
  const p=appearancePalette({...DEFAULT_APPEARANCE,darkness,accent,tint})
  for(const c of Object.values(semanticPalette(p.paper,p.text,p.isDark)))assert.ok(contrast(c.color,c.backgroundColor)>=4.5,JSON.stringify({darkness,accent,tint,c}))
 }
})
test('layout only accepts existing columns, preserves required identifier and clamps widths',()=>{
 const keys=['id','client','contact']
 assert.deepEqual(normalizeRegisterLayout(keys,['contact'],{order:['contact','invalid','contact','id'],hidden:['id','client','bad'],widths:{contact:900,id:12,bad:200}}),{order:['contact','id','client'],hidden:['client'],widths:{id:80,contact:460}})
 assert.deepEqual(moveRegisterColumn(keys,'contact','id'),['contact','id','client'])
 assert.deepEqual(moveRegisterColumn(keys,'id','missing'),keys)
 assert.deepEqual(normalizeRegisterLayout(keys,['contact'],null),{order:keys,hidden:['contact'],widths:{}})
})
