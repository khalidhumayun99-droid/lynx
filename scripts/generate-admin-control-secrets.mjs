/* LOCAL ONLY - never run in GitHub Actions, do not commit generated output.
 * Reads five distinct strong passwords from environment variables and prints
 * salted PBKDF2 hashes + new inter-Worker/session secrets, not raw passwords.
 */
import {randomBytes,pbkdf2Sync} from 'node:crypto'
const envNames=[
 ['ADMIN@CHUCK','ADMIN_CHUCK_PASSWORD'],
 ['PRANIL@CHUCK','PRANIL_CHUCK_PASSWORD'],
 ['KP@CHUCK','KP_CHUCK_PASSWORD'],
 ['Bed@CHUCK','BED_CHUCK_PASSWORD'],
 ['KH@CHUCK','KH_CHUCK_PASSWORD'],
]
const passwords=envNames.map(([id,key])=>({id,value:process.env[key]}))
if(passwords.some(p=>typeof p.value!=='string'||p.value.length<16||p.value.length>256||
 /^\w+@CHUCK$/i.test(p.value))||new Set(passwords.map(x=>x.value)).size!==passwords.length)
 throw new Error('Set five unique strong passwords (16+ characters), different from operator identifiers.')
const config={operators:passwords.map(({id,value})=>{
 const salt=randomBytes(16)
 return {id,salt:salt.toString('hex'),hash:pbkdf2Sync(value,salt,180000,32,'sha256').toString('hex')}
})}
process.stdout.write('LYNX_ADMIN_OPERATORS_JSON secret:\n'+JSON.stringify(config)+'\n')
process.stdout.write('\nLYNX_ADMIN_SESSION_SECRET secret:\n'+randomBytes(48).toString('hex')+'\n')
process.stdout.write('\nLYNX_ADMIN_INTERNAL_TOKEN secret / Domain Engine ADMIN_CONTROL_INTERNAL_TOKEN secret (same value):\n'+randomBytes(48).toString('hex')+'\n')
process.stdout.write('\nNo plaintext password was printed. Treat the entire output as sensitive and paste only into Cloudflare secret storage.\n')
