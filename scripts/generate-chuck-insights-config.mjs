/**
 * Run locally ONLY. Emits PBKDF2 credential hashes and new internal secrets.
 * No raw passwords are printed. Do not run in GitHub Actions or commit output.
 * Eight-character workspace codes are a convenience gate, not strong security.
 * Keep the rate limiter, server-side role checks and signed session cookies enabled.
 *
 * Required environment variables:
 *   CHUCK_INSIGHTS_MANAGEMENT_PASSWORD
 *   CHUCK_INSIGHTS_ATL_PASSWORDS_JSON
 * Example ATL JSON structure: {"ATL Name":"secret-unique-to-atl"}
 */
import {randomBytes,pbkdf2Sync} from 'node:crypto'
const management=process.env.CHUCK_INSIGHTS_MANAGEMENT_PASSWORD
let atls
try{atls=JSON.parse(process.env.CHUCK_INSIGHTS_ATL_PASSWORDS_JSON||'')}
catch{throw Error('Set CHUCK_INSIGHTS_ATL_PASSWORDS_JSON to a JSON map')}
if(typeof management!=='string'||management.length<8||
 !atls||typeof atls!=='object'||Array.isArray(atls)||
 Object.keys(atls).length<1||Object.keys(atls).length>50||
 Object.entries(atls).some(([name,password])=>typeof name!=='string'||name.trim().length<2||
   name.length>90||typeof password!=='string'||password.length<8))
 throw Error('Management and ATL passwords must each contain at least 8 characters; 1-50 named ATLs required.')
if(new Set([management,...Object.values(atls)]).size!==Object.keys(atls).length+1)
 throw Error('Every password must be unique to avoid ambiguous roles.')
function credential(password){
 const salt=randomBytes(16)
 return {salt:salt.toString('hex'),hash:pbkdf2Sync(password,salt,140000,32,'sha256').toString('hex')}
}
const config={version:'v1',management:credential(management),
 atls:Object.entries(atls).map(([atl,password])=>({atl,...credential(password)}))}
process.stdout.write('\nCHUCK_INSIGHTS_WORKSPACE_CONFIG_JSON (set as encrypted LYNX Worker secret):\n'+
 JSON.stringify(config)+'\n\n')
process.stdout.write('CHUCK_INSIGHTS_SESSION_KEY (LYNX secret):\n'+randomBytes(48).toString('hex')+'\n')
process.stdout.write('CHUCK_INSIGHTS_INTERNAL_TOKEN (same secret in LYNX and CHUCK under CHUCK_QBO_INSIGHTS_TOKEN):\n'+
 randomBytes(48).toString('hex')+'\n')
