import test from 'node:test';import assert from 'node:assert/strict';
import {dueJobs,recordResult} from '../scripts/lib/maintenance.mjs';
import {sameBusiness,reportMarkdown,applyRunResults} from '../scripts/lib/maintenance-run.mjs';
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
test('no-change comparison ignores check timestamps but preserves failures, dates, links, prices and order',()=>{
 const row={syncedAt:'old',items:[{name:'A',publishedAt:'2026-12-01',destinationUrl:null,price:1}],failures:[]};
 assert.ok(sameBusiness(JSON.stringify(row),JSON.stringify({...row,syncedAt:'new'})));
 for(const patch of [{failures:[{sourceId:'broken'}]},{items:[{...row.items[0],publishedAt:'2026-12-02'}]},{items:[{...row.items[0],destinationUrl:'https://example.com'}]},{items:[{...row.items[0],price:2}]}])assert.ok(!sameBusiness(JSON.stringify(row),JSON.stringify({...row,...patch})));
 assert.ok(!sameBusiness('[1,2]','[2,1]'));
 assert.match(reportMarkdown({startedAt:'now',status:'no_change',jobs:[{id:'news',outcome:'success'}]}),/no_change/);
});
test('a failing news source remains a recorded failure without backing off healthy sources',()=>{
 const prior=recordResult(config,{},'news','failure',now);
 const partial=applyRunResults(config,prior,[{id:'news',outcome:'failure',failures:[{sourceId:'aibase-daily'}]}],now+60000);
 assert.equal(partial.jobs.news.lastSuccessAt,null);assert.equal(partial.jobs.news.failures,2);
 assert.equal(Date.parse(partial.jobs.news.retryAfter),now+16*60000);assert.equal(partial.jobs.news.partial,true);
 const failed=applyRunResults(config,prior,[{id:'news',outcome:'failure',error:'whole command failed'}],now+60000);
 assert.equal(Date.parse(failed.jobs.news.retryAfter),now+31*60000);
});
test('runner always leaves a report for a blocked dirty checkout and never changes user files',async()=>{
 const {mkdtemp,writeFile,readFile,rm}=await import('node:fs/promises');
 const {tmpdir}=await import('node:os');const {join}=await import('node:path');
 const {execFileSync}=await import('node:child_process');const {fileURLToPath}=await import('node:url');
 const root=await mkdtemp(join(tmpdir(),'ai-hub-runner-'));
 const script=fileURLToPath(new URL('../scripts/maintenance-run.mjs',import.meta.url));
 try{
  execFileSync('git',['init','-q'],{cwd:root});
  await writeFile(join(root,'user-work.txt'),'keep this work');
  assert.throws(()=>execFileSync(process.execPath,[script],{cwd:root,stdio:'pipe'}));
  assert.equal(await readFile(join(root,'user-work.txt'),'utf8'),'keep this work');
  const report=JSON.parse(await readFile(join(root,'.maintenance/latest-run.json'),'utf8'));
  assert.equal(report.status,'blocked_dirty');assert.ok(report.finishedAt);
  assert.match(await readFile(join(root,'.maintenance/latest-run.md'),'utf8'),/blocked_dirty/);
  await assert.rejects(readFile(join(root,'.maintenance/lock.json')),{code:'ENOENT'});
 }finally{await rm(root,{recursive:true,force:true});}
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
