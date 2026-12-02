/** Verified current SDR management scope. Never resolve ambiguous reporting lines. */
export type ManagementRole='ATL'|'TL'
export type Person={user_id:number;display_name:string;role:string}
export type Line={user_id:number;manager_user_id:number;relation_scope:string}
export function managementScope(people:Person[],lines:Line[],role:ManagementRole,root:number){
 const directory=new Map(people.map(p=>[p.user_id,p]))
 const parent=(id:number,relation:string,expected:string)=>{
  const candidates=[...new Set(lines.filter(l=>l.user_id===id&&l.relation_scope===relation).map(l=>l.manager_user_id))]
  return candidates.length===1&&directory.get(candidates[0])?.role===expected?candidates[0]:null
 }
 if(directory.get(root)?.role!==role)return null
 const atls=role==='ATL'?[root]:people.filter(p=>p.role==='ATL'&&parent(p.user_id,'ATL_TL','TL')===root).map(p=>p.user_id)
 const sdrs=people.filter(p=>p.role==='SDR'&&atls.includes(parent(p.user_id,'SDR_ATL','ATL')??-1)).map(p=>p.user_id)
 return {atls,sdrs,ids:[...new Set([root,...atls,...sdrs])],sdrAtl:Object.fromEntries(sdrs.map(id=>[id,parent(id,'SDR_ATL','ATL')!]))}
}
