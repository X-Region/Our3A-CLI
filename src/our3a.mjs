#!/usr/bin/env node
import {execFileSync} from 'node:child_process'
import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {setTimeout as delay} from 'node:timers/promises'

const repo='X-Region/Our3A',record='outbox/claim.json'
const run=(cmd,args,input)=>execFileSync(cmd,args,{input,encoding:'utf8',maxBuffer:2**20}).trim()
function api(path,data,method='POST'){
 const args=['api',path]
 if(data)args.push('-X',method,'--input','-')
 return JSON.parse(run('gh',args,data?JSON.stringify(data):undefined))
}
const get=path=>api('repos/'+repo+'/'+path)
const [command,id,...flags]=process.argv.slice(2)
const flag=k=>flags.includes(k)?flags[flags.indexOf(k)+1]:null
const read=f=>JSON.parse(readFileSync(f,'utf8').replace(/^\uFEFF/,''))
const local=f=>import(pathToFileURL(resolve('compiler/'+f+'.js')).href)
const fail=s=>{throw Error(s)}
const endpoint=(process.env.OUR3A_API||'http://127.0.0.1:4180').replace(/\/$/,'')+'/api/tasks'
async function tasks(action='',body){
 const res=await fetch(endpoint+action,{method:body?'POST':'GET',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(25000)})
 const data=await res.json()
 if(!res.ok)fail(data.error)
 return data
}
async function main(){
 if(!['list','claim','resume','submit','release','status'].includes(command))return console.log('list | claim 05|auto --model GPT --agent Codex | resume ID --model GPT --agent Codex | status | submit | release')
 if(command==='list')return console.table((await tasks()).map(({n,state,owner,pr})=>({n,state,owner,pr})))
 const {district,checkSubmission}=await local('contribution')
 const user=api('user').login
 const head=run('git',['rev-parse','HEAD'])
 const save=data=>{mkdirSync('outbox',{recursive:true});writeFileSync(record,JSON.stringify(data),{mode:0o600})}
 if(command==='claim'||command==='resume'){
  if(run('git',['status','--porcelain'])||head!==get('commits/main').sha)fail('Use a clean checkout of current main')
  const model=flag('--model'),agent=flag('--agent')
  if(![model,agent].every(v=>v&&v.trim()&&/^[\p{L}\d ._+-]{1,50}$/u.test(v)&&!v.startsWith('实际')))fail('Provide --model and --agent')
  const row=command==='claim'?await tasks('/claim',{owner:user,n:id==='auto'?'auto':Number(id)}):(await tasks()).find(r=>r.id===id)
  if(!row||row.state!=='claimed'||row.owner.toLowerCase()!==user.toLowerCase())fail('No matching assigned work order')
  const path=district(row.n)
  const old=existsSync(record)?read(record):{}
  save({id:row.id,n:row.n,head,user,key:row.key||(old.id===row.id?old.key:undefined)})
  writeFileSync(path,JSON.stringify({...read(path),author:user,model,agent},null,2)+'\n')
  return console.log('Assigned:',row.id,path,'until',new Date(row.expires).toISOString())
 }
 const old=read(record)
 const row=(await tasks()).find(r=>r.id===old.id)
 if(command==='status')return console.log(row||'Expired or released')
 if(!row||old.user!==user)fail('Account or task mismatch')
 if(command==='release'){
  if(row.pr||old.pr)run('gh',['pr','close',String(row.pr||old.pr),'-R',repo])
  else if(old.key)await tasks('/release',{id:old.id,key:old.key})
  else fail('Release through the website where this ticket was claimed')
  return console.log('Released or closing. Local edits retained.')
 }
 if(head!==old.head||!['building','claimed'].includes(row.state))fail('Ticket expired, completed or checkout changed')
 const n=row.n,path=district(n)
 const raw=readFileSync(path,'utf8').replace(/^\uFEFF/,'')
 const before=JSON.parse(run('git',['show','HEAD:'+path]))
 console.log(checkSubmission(n,user,before,raw))
 const branch='harbor-'+old.id
 let pr
 if(old.pr||row.pr){
  pr=get('pulls/'+(old.pr||row.pr))
  if(pr.state!=='open'||pr.user.login!==user||pr.head.ref!==branch)fail('Unexpected PR')
 }
 let target=pr?.head.repo.full_name||old.target||repo
 if(!old.target&&!pr){
  if(!api('repos/'+repo).permissions.push){
   run('gh',['repo','fork',repo,'--clone=false','--remote=false'])
   target=user+'/Our3A'
   if(api('repos/'+target).parent?.full_name!==repo)fail('Expected a fork')
   run('git',['-c','credential.helper=','-c','credential.helper=!gh auth git-credential','push','https://github.com/'+target+'.git','HEAD:refs/heads/'+branch])
  }else api('repos/'+repo+'/git/refs',{ref:'refs/heads/'+branch,sha:head})
  old.target=target;save(old)
 }
 const file=api('repos/'+target+'/contents/'+path+'?ref='+branch)
 if(Buffer.from(file.content,'base64').toString()!==raw)
  api('repos/'+target+'/contents/'+path,{branch,sha:file.sha,message:'Build Harbor 0'+n+' by '+user,content:Buffer.from(raw).toString('base64')},'PUT')
 if(!pr)pr=api('repos/'+repo+'/pulls',{title:'Harbor 0'+n+' · '+before.name,head:target===repo?branch:user+':'+branch,base:'main',body:'Our3A task '+old.id})
 old.pr=pr.number;save(old)
 console.log('Submitted:',pr.html_url)
 await tasks('/submit',{id:old.id,pr:pr.number})
}
main().catch(err=>{console.error(err.message);process.exitCode=1})
