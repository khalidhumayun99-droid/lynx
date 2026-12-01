// UI eligibility only: CHUCK independently verifies the canonical identity, owner, employee consent, and transaction guards.
const ROLE_TEAM: Readonly<Record<string,string>> = Object.freeze({SDR:'SDR',ATL:'SDR',TL:'SDR',COE:'COE',COE_ATL:'COE',COE_TL:'COE',APM:'APM',PM:'APM'})
export function eligibleForLoginRepair(p:{active:number;role:string;team:string|null;loginIdentityStatus?:string;email:string|null;updated_at:string|null}):boolean{
 return p.active===1&&Object.hasOwn(ROLE_TEAM,p.role)&&ROLE_TEAM[p.role]===p.team&&p.loginIdentityStatus==='MISSING'&&!!p.email&&!!p.updated_at
}
