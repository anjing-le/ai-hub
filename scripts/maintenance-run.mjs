import {readFile,writeFile,mkdir,rename,unlink} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {randomUUID} from 'node:crypto';
import {validateMaintenance,dueJobs,recordResult} from './lib/maintenance.mjs';
import {sameBusiness,reportMarkdown} from './lib/maintenance-run.mjs';
const exec=promisify(execFile),stamp=()=>new Date().toISOString();
const runId=stamp().replace(/[:.]/g,'-')+'-'+process.pid;
const root='.maintenance',folder=`${root}/runs/${runId}`;
await mkdir(folder,{recursive:true,mode:0o700});
const report={runId,trigger:process.env.AI_HUB_TRIGGER||'manual',startedAt:stamp(),status:'running',jobs:[]};
const readJson=async(path,fallback)=>{try{return JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code==='ENOENT')return fallback;throw e;}};
const atomic=async(path,value)=>{await writeFile(path+'.tmp',JSON.stringify(value,null,2)+'\n',{mode:0o600});await rename(path+'.tmp',path);};
async function saveReport(){
 await atomic(folder+'/report.json',report);await atomic(root+'/latest-run.json',report);
 const md=reportMarkdown(report);await writeFile(folder+'/report.md',md);await writeFile(root+'/latest-run.md',md);
}
async function command(file,args,options={}){
 await writeFile(folder+'/commands.log',`\n[${stamp()}] ${file} ${args.join(' ')}\n`,{flag:'a',mode:0o600});
 try{const r=await exec(file,args,{maxBuffer:16*1024*1024,timeout:300000,...options});await writeFile(folder+'/commands.log',r.stdout+r.stderr,{flag:'a'});return r.stdout.trim();}
 catch(e){await writeFile(folder+'/commands.log',(e.stdout||'')+(e.stderr||'')+'\n'+e.message+'\n',{flag:'a'});throw Error(`${file} ${args.join(' ')} failed (${e.code||'timeout'})`);}
}
const git=(...args)=>command('git',args);
let token=null,config,state,committed=false,oursStaged=false,baseline=new Map();
async function capture(paths){const out=new Map();for(const p of paths){try{out.set(p,await readFile(p,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;out.set(p,null);}}return out;}
async function restore(snapshot){for(const [p,body]of snapshot)if(body===null)await unlink(p).catch(e=>{if(e.code!=='ENOENT')throw e;});else await writeFile(p,body);}
async function recordJobs(jobs){for(const j of jobs)state=recordResult(config,state,j.id,j.outcome==='success'?'success':'failure');await atomic(root+'/state.json',state);}
async function verify(pending){
 const deadline=Date.now()+60000;
 while(Date.now()<deadline){
  try{
   const info=JSON.parse(await command('curl',['-fsS','--max-time','12',config.siteUrl+'build-info.json']));
   if(info.commit===pending.commit){
    for(const p of pending.outputs){
     const remote=JSON.parse(await command('curl',['-fsS','--max-time','15',config.siteUrl+p.replace(/^public\//,'')]));
     const expected=JSON.parse(await git('show',`${pending.commit}:${p}`));
     if(JSON.stringify(remote)!==JSON.stringify(expected))throw Error('online mismatch: '+p);
    }
    return true;
   }
  }catch(e){report.verificationNote=e.message;}
  await new Promise(resolve=>setTimeout(resolve,5000));
 }
 return false;
}
try{
 token=randomUUID();
 try{await writeFile(root+'/lock.json',JSON.stringify({token,pid:process.pid,createdAt:stamp(),runId}),{flag:'wx',mode:0o600});}
 catch(e){if(e.code==='EEXIST'){token=null;report.status='skipped_locked';report.reason='已有执行锁；未删除锁、未启动重复采集';}throw e;}
 if(await git('status','--porcelain')){report.status='blocked_dirty';throw Error('工作区有改动；未覆盖或暂存其他工作，请查看git status');}
 await git('fetch','origin','main');await git('pull','--ff-only','origin','main');
 config=validateMaintenance(await readJson('config/maintenance.json'));
 report.revision=config.revision;report.codeCommit=await git('rev-parse','HEAD');
 state=await readJson(root+'/state.json',{jobs:{}});
 const pending=await readJson(root+'/pending-publication.json',null);
 if(pending){
  report.publication={...pending,verified:false};report.jobs=pending.jobs;
  if(await verify(pending)){
   report.publication.verified=true;await recordJobs(pending.jobs);
   state.lastPublishedAt=stamp();state.lastPublishedCommit=pending.commit;await atomic(root+'/state.json',state);
   await unlink(root+'/pending-publication.json');report.status='published';report.reason='已完成上一轮的线上验收，本轮未重复采集';
  }else{report.status='pending_verification';report.reason='上一轮仍待线上验收；未重复提交、未标记成功';}
 }else if(!config.enabled){report.status='disabled';report.reason='配置已关闭';}
 else{
  const forced=process.argv.includes('--force');
  report.forced=forced;
  const jobs=forced?config.jobs.filter(j=>j.enabled):dueJobs(config,state);
  report.due=jobs.map(j=>j.id);report.disabled=config.jobs.filter(j=>!j.enabled).map(j=>({id:j.id,reason:j.notes}));
  const paths=[...new Set(jobs.flatMap(j=>j.outputs))];
  baseline=await capture(paths);await atomic(folder+'/before.json',Object.fromEntries(baseline));
  for(const job of jobs){
   if(job.executor==='agent'){report.jobs.push({id:job.id,outcome:'agent_required',reason:'需Agent按公开主榜复核，不能由脚本假装完成'});continue;}
   const before=await capture(job.outputs),result={id:job.id,startedAt:stamp(),outcome:'success'};
   try{
    for(const cmd of [...job.commands,...job.checks])await command('/bin/sh',['-c',cmd]);
    if(job.outputs.includes('public/data/source-collection.json')){
     const data=await readJson('public/data/source-collection.json',{});result.failures=data.failures||[];
     result.degraded=Object.entries(data.evidence||{}).filter(([,e])=>e.collectionMode).map(([source,e])=>({source,mode:e.collectionMode,note:e.note}));
     if(result.failures.length)result.outcome='failure';
    }
   }catch(e){result.outcome='failure';result.error=e.message;await restore(before);}
   result.finishedAt=stamp();report.jobs.push(result);await saveReport();
  }
  const after=await capture(paths),changed=paths.filter(p=>!sameBusiness(baseline.get(p),after.get(p)));
  report.changedFiles=changed;
  const activeJobs=report.jobs.filter(j=>j.outcome!=='agent_required');
  const successes=activeJobs.filter(j=>j.outcome==='success');
  const healthDue=successes.length&&(!state.lastPublishedAt||Date.now()-Date.parse(state.lastPublishedAt)>=config.healthPublishMinutes*60000);
  if(!changed.length&&!healthDue){
   await restore(baseline);await recordJobs(activeJobs);
   report.status=activeJobs.some(j=>j.outcome==='failure')?'failed':'no_change';report.reason=jobs.length?'已检查，无业务变化；已还原仅时间戳改动，保持工作区干净':'本轮没有到期任务';
  }else{
   await command('npm',['run','build']);
   await git('fetch','origin','main');
   if(await git('rev-parse','origin/main')!==report.codeCommit)throw Error('采集期间远端main变化；本轮结果已留存，回退本轮产物，下一轮同步后重试');
   if((await readJson('config/maintenance.json')).revision!==report.revision)throw Error('配置版本变化，停止发布');
   const dirty=(await git('diff','--name-only')).split('\n').filter(Boolean);
   if(dirty.some(p=>!paths.includes(p)))throw Error('检测到产物白名单外改动，停止发布');
   const publishPaths=paths.filter(p=>baseline.get(p)!==after.get(p));
   if(publishPaths.length){
    await git('add','--',...publishPaths);oursStaged=true;
    await git('commit','-m',changed.length?'chore(data): refresh scheduled source data':'chore(data): refresh successful source health checks');
    committed=true;const commit=await git('rev-parse','HEAD');
    const next={commit,outputs:publishPaths,jobs:activeJobs,createdAt:stamp()};await atomic(root+'/pending-publication.json',next);
    report.publication={commit,verified:false};await git('push','origin','main');
    if(await verify(next)){
     report.publication.verified=true;await recordJobs(activeJobs);
     state.lastPublishedAt=stamp();state.lastPublishedCommit=commit;await atomic(root+'/state.json',state);
     await unlink(root+'/pending-publication.json');report.status=activeJobs.some(j=>j.outcome==='failure')?'published_partial':'published';
    }else{report.status='pending_verification';report.reason='已推送，线上尚未验收；下轮先验收，不重复采集或提交';}
   }else{await recordJobs(activeJobs);report.status='no_change';report.reason='没有需要提交的文件';}
  }
 }
}catch(e){
 report.reason=report.reason||e.message;
 if(report.status==='running')report.status=committed?'needs_attention':'failed';
 if(!committed&&baseline.size){if(oursStaged)await git('reset','--quiet','--',...[...baseline.keys()]);await restore(baseline);}
 if(config&&state&&report.jobs.length&&!committed)await recordJobs(report.jobs.filter(j=>j.outcome!=='agent_required').map(j=>({...j,outcome:'failure'})));
}finally{
 report.finishedAt=stamp();
 report.data={};
 for(const [key,path]of Object.entries({reset:'public/data/reset.json',news:'public/data/updates-curated.json',rankings:'public/data/rankings-curated.json'})){
  const data=await readJson(path,null);if(data)report.data[key]={snapshotAt:data.syncedAt,tracks:data.tracks?Object.fromEntries((Array.isArray(data.tracks)?data.tracks:Object.entries(data.tracks).map(([id,t])=>({...t,id}))).map(t=>[t.id,{count:t.items?.length||0,first:t.items?.[0]?.title||t.items?.[0]?.name||null}])):undefined};
 }
 try{await saveReport();}
 finally{if(token){const lock=await readJson(root+'/lock.json',null);if(lock?.token===token)await unlink(root+'/lock.json');}}
 console.log(reportMarkdown(report));
 if(['failed','needs_attention','blocked_dirty','published_partial'].includes(report.status))process.exitCode=1;
}
