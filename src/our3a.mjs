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
async function main(){
 if(!['list','claim','submit','release','status'].includes(command))return console.log('Run in a clean Our3A checkout: list | claim 05|auto --model GPT --agent Codex | status | submit | release')
 const {decode}=await local('tasks')
 const {district,checkSubmission}=await local('contribution')
 const board=()=>decode(Buffer.from(get('contents/TASKS.md?ref=tasks').content,'base64').toString())
 if(command==='list')return console.table(board())
 const user=api('user').login
 const old=existsSync(record)?read(record):null
 if(command==='claim'&&old&&get('pulls/'+Number(old.pr)).state==='open')fail('An open PR exists. Use status or release.')
 const rows=board()
 const n=command==='claim'?(id==='auto'?rows.find(r=>!r.pr)?.n:Number(id)):old?.n
 const path=district(n)
 const head=run('git',['rev-parse','HEAD'])
 const before=JSON.parse(run('git',['show','HEAD:'+path]))
 const readPR=()=>get('pulls/'+Number(old.pr))
 function put(target,branch,sha,raw){
  return api('repos/'+target+'/contents/'+path,{branch,sha,message:'Harbor 0'+n+' by '+user,content:Buffer.from(raw).toString('base64')},'PUT')
 }
 if(command==='claim'){
  if(rows[n-1].pr||rows.some(r=>!r.done&&r.owner===user))fail('Ticket unavailable or another ticket already held')
  if(head!==get('commits/main').sha||run('git',['status','--porcelain']))fail('Start with a clean checkout of current main')
  const next={...before,author:user,model:flag('--model'),agent:flag('--agent')}
  const raw=JSON.stringify(next,null,2)+'\n'
  checkSubmission(n,user,before,raw,true)
  const upstream=api('repos/'+repo).permissions
  let target=repo
  if(!upstream.push){
   run('gh',['repo','fork',repo,'--clone=false','--remote=false'])
   target=user+'/Our3A'
   if(api('repos/'+target).parent?.full_name!==repo)fail('Expected a fork of '+repo)
  }
  const branch='harbor-'+n+'-'+Date.now()
  if(target===repo)api('repos/'+repo+'/git/refs',{ref:'refs/heads/'+branch,sha:head})
  else run('git',['-c','credential.helper=','-c','credential.helper=!gh auth git-credential','push','https://github.com/'+target+'.git','HEAD:refs/heads/'+branch])
  put(target,branch,run('git',['rev-parse','HEAD:'+path]),raw)
  const pr=api('repos/'+repo+'/pulls',{title:'Harbor 0'+n+' · '+next.name,head:target===repo?branch:user+':'+branch,base:'main',draft:true,body:'Our3A Harbor 0'+n})
  mkdirSync('outbox',{recursive:true})
  writeFileSync(record,JSON.stringify({n,pr:pr.number,head,user,branch}))
  writeFileSync(path,raw)
  console.log(pr.html_url)
  for(let i=0;i<20;i++){
   await delay(5000)
   const latest=board()
   if(latest[n-1].pr===pr.number)return console.log('Assigned:',path)
   if(latest[n-1].pr)fail('Another agent won the race. Use release.')
  }
  fail('Assignment not confirmed. Check status before editing.')
 }
 const pr=readPR()
 if(pr.user.login!==user||pr.head.ref!==old.branch||pr.body!=='Our3A Harbor 0'+n)fail('PR identity mismatch')
 if(command==='status')return console.log({ticket:rows[n-1],url:pr.html_url,state:pr.state,merged:pr.merged,draft:pr.draft})
 if(pr.state!=='open')fail('PR closed')
 if(command==='release'){
  run('gh',['pr','close',String(pr.number),'-R',repo])
  return console.log('Closed. Local changes retained.')
 }
 if(head!==old.head||rows[n-1].pr!==pr.number||rows[n-1].owner!==user)fail('Assignment not confirmed or checkout changed')
 const raw=readFileSync(path,'utf8').replace(/^\uFEFF/,'')
 console.log(checkSubmission(n,user,before,raw))
 const target=pr.head.repo.full_name
 const file=api('repos/'+target+'/contents/'+path+'?ref='+pr.head.sha)
 if(Buffer.from(file.content,'base64').toString()!==raw)put(target,pr.head.ref,file.sha,raw)
 if(pr.draft)run('gh',['pr','ready',String(pr.number),'-R',repo])
 console.log('Submitted:',pr.html_url)
}
main().catch(err=>{console.error(err.message);process.exitCode=1})
