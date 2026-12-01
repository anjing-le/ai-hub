import assert from 'node:assert/strict';
export function validateMaintenance(config){
 assert.equal(config.version,1);
 assert.equal(typeof config.enabled,'boolean');
 assert.ok(Number.isFinite(config.retryMinutes)&&config.retryMinutes>=5);
 assert.ok(Number.isFinite(config.maxBackoffMinutes)&&config.maxBackoffMinutes>=config.retryMinutes);
 assert.equal(config.tickMinutes,5,'改变唤醒周期需在执行机同步修改Codex任务');
 assert.ok(Array.isArray(config.jobs));
 assert.equal(new Set(config.jobs.map(j=>j.id)).size,config.jobs.length);
 for(const j of config.jobs){assert.ok(j.id&&Number.isFinite(j.intervalMinutes)&&j.intervalMinutes>=5);assert.equal(typeof j.enabled,'boolean');for(const k of ['commands','checks','outputs'])assert.ok(Array.isArray(j[k]));}
 return config;
}
export function dueJobs(config,state,nowMs=Date.now()){
 validateMaintenance(config);
 if(!config.enabled)return [];
 return config.jobs.filter(j=>{
  if(!j.enabled)return false;
  const last=state.jobs?.[j.id];
  if(last?.retryAfter&&Date.parse(last.retryAfter)>nowMs)return false;
  return !last?.lastSuccessAt||nowMs-Date.parse(last.lastSuccessAt)>=j.intervalMinutes*60000;
 });
}
export function recordResult(config,state,id,outcome,nowMs=Date.now()){
 validateMaintenance(config);assert.ok(config.jobs.some(j=>j.id===id),'未知任务');assert.ok(['success','failure'].includes(outcome));
 const prior=state.jobs?.[id]||{},stamp=new Date(nowMs).toISOString();
 const failures=outcome==='success'?0:(prior.failures||0)+1;
 const delay=Math.min(config.maxBackoffMinutes,config.retryMinutes*2**Math.min(failures-1,8));
 return {...state,jobs:{...state.jobs,[id]:{...prior,lastAttemptAt:stamp,lastSuccessAt:outcome==='success'?stamp:prior.lastSuccessAt||null,failures,retryAfter:outcome==='failure'?new Date(nowMs+delay*60000).toISOString():null}}};
}
