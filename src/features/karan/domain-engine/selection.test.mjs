import test from 'node:test'
import assert from 'node:assert/strict'
import { CONTACT_COUNT_OPTIONS, getSeamlessProspectingDomains, seamlessProspectingCsv, selectRankedDomainContacts } from './selection.ts'

const domain = (website, ids, dnp = false, verified = true) => ({
  website, dnp, verified, contactCount: ids.length,
  contacts: ids.map((id) => ({ id, first_name: 'Lead' + id })),
})

test('quick add selects ranked 5, 10, 15, 20, or 25 contacts without affecting another domain', () => {
  const a = domain('eaton.com', Array.from({length:30},(_,i)=>i+1))
  const b = domain('abb.com',[101,102])
  for (const n of CONTACT_COUNT_OPTIONS) {
    const selected=selectRankedDomainContacts(new Set([101,102]),a,n)
    assert.equal(selected.size,n+2)
    assert.deepEqual([...selected].filter((id)=>id<100),Array.from({length:n},(_,i)=>i+1))
  }
  const selected=selectRankedDomainContacts(new Set([1,2,101]),a,5)
  assert.deepEqual([...selected].sort((x,y)=>x-y),[1,2,3,4,5,101])
  assert.deepEqual([...selectRankedDomainContacts(new Set([101]),b,25)].sort((x,y)=>x-y),[101,102])
})

test('DNP companies do not add contacts or clear existing selections',()=>{
  const selected=selectRankedDomainContacts(new Set([101,999]),domain('blocked.com',[1,2],true),5)
  assert.deepEqual([...selected],[101,999])
})

test('Seamless list contains only non-DNP domains with zero COE contacts',()=>{
  const items=[
    domain('no-leads.com',[],false,false),
    domain('has-leads.com',[1],false,false),
    domain('dnp.com',[],true,false),
    domain('unverified-but-has-lead.com',[2],false,false),
    domain('no-leads.com',[],false,false),
  ]
  assert.deepEqual(getSeamlessProspectingDomains(items),['no-leads.com'])
})

test('Seamless CSV has exact DOMAIN header, proper newlines and escaping',()=>{
  assert.equal(seamlessProspectingCsv(['eaton.com','abb.com']), 'DOMAIN\n"eaton.com"\n"abb.com"')
  assert.equal(seamlessProspectingCsv([]),'DOMAIN')
})

test('company with only QBO-flagged contacts is not sent for Seamless prospecting',()=>{
  const result={...domain('qbo-company.com',[],false,false),suppressedContacts:3}
  assert.deepEqual(getSeamlessProspectingDomains([result]),[])
})
