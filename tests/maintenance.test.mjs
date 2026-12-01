import test from 'node:test';import assert from 'node:assert/strict';
import {dueJobs,recordResult} from '../scripts/lib/maintenance.mjs';
const config={version:1,tickMinutes:5,enabled:true,retryMinutes:15,maxBackoffMinutes:120,jobs:[{id:'news',enabled:true,intervalMinutes:15,commands:[],checks:[],outputs:[]},{id:'manual',enabled:false,intervalMinutes:60,commands:[],checks:[],outputs:[]}]};
const now=Date.parse('2026-12-01T12:00:00Z');
test('first run is due, disabled jobs never run and configured intervals reload immediately',()=>{
 assert.deepEqual(dueJobs(config,{},now).map(j=>j.id),['news']);
 const state=recordResult(config,{},'news','success',now);
 assert.equal(dueJobs(config,state,now+5*60000).length,0);
 assert.equal(dueJobs(config,state,now+15*60000).length,1);
 const changed={...config,jobs:config.jobs.map(j=>({...j,intervalMinutes:5}))};
 assert.equal(dueJobs(changed,state,now+5*60000).length,1);
 assert.equal(dueJobs({...config,enabled:false},state,now+9999999).length,0);
});
test('failed attempts back off and never count as successful refreshes',()=>{
 let state=recordResult(config,{},'news','failure',now);
 assert.equal(state.jobs.news.lastSuccessAt,null);
 assert.equal(dueJobs(config,state,now+5*60000).length,0);
 assert.equal(dueJobs(config,state,now+15*60000).length,1);
 state=recordResult(config,state,'news','failure',now+15*60000);
 assert.equal(Date.parse(state.jobs.news.retryAfter),now+45*60000);
});

test('CLI exclusive lock and token protect state from overlapping runners',async()=>{
 const {mkdtemp,mkdir,writeFile,readFile,rm}=await import('node:fs/promises');
 const {tmpdir}=await import('node:os');const {join}=await import('node:path');
 const {execFileSync}=await import('node:child_process');const {fileURLToPath}=await import('node:url');
 const root=await mkdtemp(join(tmpdir(),'ai-hub-maintenance-'));
 const script=fileURLToPath(new URL('../scripts/maintenance.mjs',import.meta.url));
 await mkdir(join(root,'config'));await writeFile(join(root,'config/maintenance.json'),JSON.stringify(config));
 const run=(args,token='')=>execFileSync(process.execPath,[script,...args],{cwd:root,env:{...process.env,AI_HUB_RUN_TOKEN:token},encoding:'utf8',stdio:['ignore','pipe','pipe']});
 try{
  const token=run(['lock']).trim();assert.ok(token);
  assert.throws(()=>run(['lock']));
  assert.throws(()=>run(['record','news','success'],'wrong'));
  run(['record','news','success'],token);
  const state=JSON.parse(await readFile(join(root,'.maintenance/state.json'),'utf8'));assert.ok(state.jobs.news.lastSuccessAt);
  run(['unlock'],token);const again=run(['lock']).trim();run(['unlock'],again);
 }finally{await rm(root,{recursive:true,force:true});}
});
