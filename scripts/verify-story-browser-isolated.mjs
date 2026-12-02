import {spawn,spawnSync} from 'node:child_process'
const run=(args)=>{const r=spawnSync(args[0],args.slice(1),{stdio:'inherit',timeout:240000});if(r.status!==0)throw Error('Browser validation command failed: '+args.join(' '))}
console.log('ISOLATED STORY BROWSER VALIDATION START: 267f706387cfbf6d59ed8e080db3a9f5a232c58b')
run(['npm','install','--no-save','--package-lock=false','--ignore-scripts','playwright@1.55.0'])
run(['npx','playwright','install','chromium'])
const server=spawn('npm',['run','preview','--','--host','127.0.0.1','--port','4173','--strictPort'],{stdio:'inherit',detached:true})
try{
 let ready=false
 for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:4173/')).ok){ready=true;break}}catch{};await new Promise(r=>setTimeout(r,1000))}
 if(!ready)throw Error('Preview unavailable')
 run(['node','operations/tests/prototype-roles-browser.mjs'])
 console.log('ISOLATED STORY BROWSER VALIDATION PASSED: 267f706387cfbf6d59ed8e080db3a9f5a232c58b')
}finally{try{process.kill(-server.pid,'SIGTERM')}catch{}}
