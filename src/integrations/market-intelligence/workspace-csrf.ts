/** Stateless, actor- and origin-bound CSRF challenge; never exposes the signing secret. */
const PATTERN=/^([a-z0-9]{1,10})_([a-f0-9]{32})_([a-f0-9]{64})$/
const hex=(bytes:Uint8Array)=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
async function signature(secret:string,subject:string,origin:string,issued:string,nonce:string){
 const enc=new TextEncoder()
 const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 return hex(new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(['mi-csrf/v1',subject,origin,issued,nonce].join(':')))))
}
export async function issueWorkspaceCsrf(secret:string,subject:string,origin:string):Promise<string>{
 const issued=Math.floor(Date.now()/1000).toString(36),nonce=hex(crypto.getRandomValues(new Uint8Array(16)))
 return issued+'_'+nonce+'_'+await signature(secret,subject,origin,issued,nonce)
}
export async function verifyWorkspaceCsrf(token:string,secret:string,subject:string,origin:string):Promise<boolean>{
 const match=PATTERN.exec(token)
 if(!match)return false
 const age=Math.floor(Date.now()/1000)-parseInt(match[1],36)
 if(!Number.isSafeInteger(age)||age<0||age>=600)return false
 const expected=await signature(secret,subject,origin,match[1],match[2])
 let difference=0;for(let i=0;i<64;i++)difference|=expected.charCodeAt(i)^match[3].charCodeAt(i)
 return difference===0
}
