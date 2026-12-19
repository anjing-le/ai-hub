import test from 'node:test';
import assert from 'node:assert/strict';
import {deriveAlertState,formatCountdown} from '../public/reset-status.js';
const target=Date.parse('2026-12-02T00:00:00Z');
const schedule={resetType:'global',schedulePrecision:'datetime',scheduleWindow:{startAt:new Date(target).toISOString(),endAt:new Date(target).toISOString()}};
const prod={nextScheduled:schedule};
const fresh={isExpired:false};
test('countdown rounds seconds, stays nonnegative and uses Beijing target',()=>{
 assert.equal(formatCountdown(3661000),'1小时01分01秒');assert.equal(formatCountdown(-1),'0小时00分00秒');
 const state=deriveAlertState(prod,fresh,target-1001);
 assert.equal(state.heroText,'全局重置已排期');assert.match(state.heroNote,/倒计时 0小时00分02秒/);assert.match(state.heroNote,/12\/02 08:00/);
});
test('exact endpoint and later wait for confirmation, never claim completion',()=>{
 for(const now of [target,target+1000])assert.equal(deriveAlertState(prod,fresh,now).heroText,'预计时间已到，等待确认');
 const complete={latestCompleted:{time:new Date(target+1000).toISOString(),resetType:'global'}};
 assert.equal(deriveAlertState(complete,fresh,target+2000).heroText,'全局重置已完成');
 assert.equal(deriveAlertState({...complete,nextScheduled:schedule},fresh,target+2000).tone,'upcoming');
});
test('a schedule window counts to start then to end',()=>{
 const p={nextScheduled:{...schedule,scheduleWindow:{startAt:new Date(target).toISOString(),endAt:new Date(target+3600000).toISOString()}}};
 assert.match(deriveAlertState(p,fresh,target-1000).heroText,/全局重置已排期/);assert.match(deriveAlertState(p,fresh,target-1000).heroNote,/距时段开始/);
 assert.equal(deriveAlertState(p,fresh,target).heroText,'全局重置已排期');assert.match(deriveAlertState(p,fresh,target).heroNote,/距时段结束/);assert.equal(deriveAlertState(p,fresh,target).tone,'upcoming');
 assert.match(deriveAlertState(p,fresh,target+3600000).heroText,/等待确认/);
});
test('expired snapshots retain known schedule with a clear freshness warning',()=>{
 assert.match(deriveAlertState(prod,{isExpired:true},target-1000).heroNote,/数据待更新/);
 assert.match(deriveAlertState(prod,{isExpired:true},target).heroText,/等待确认/);
 assert.equal(deriveAlertState({},fresh,target).heroText,'暂无重置计划');
});

test('elapsed schedules show the Beijing target and time since due without asserting completion',()=>{
 const p={nextScheduled:null,latestElapsedSchedule:schedule};
 const state=deriveAlertState(p,fresh,target+(2*3600+39*60+49)*1000);
 assert.equal(state.heroText,'预计时间已到，等待确认');
 assert.match(state.heroNote,/12\/02 08:00/);assert.match(state.heroNote,/已过 2小时39分49秒/);
 assert.doesNotMatch(state.heroNote,/已完成重置/);
 assert.match(deriveAlertState(p,{isExpired:true},target+1000).heroNote,/数据待更新/);
});

test('no confirmation means unknown occurrence, not proof of no reset; old completion cannot fulfill a new plan',()=>{
 const previous={latestCompleted:{time:new Date(target-86400000).toISOString(),resetType:'global'}};
 assert.equal(deriveAlertState(previous,fresh,target).heroText,'暂无重置计划');
 assert.equal(deriveAlertState(previous,fresh,target).heroNote,'');
 const earlier={latestCompleted:{time:new Date(target-1000).toISOString(),resetType:'global'},nextScheduled:{...schedule,scheduleWindow:{startAt:new Date(target+1000).toISOString(),endAt:new Date(target+3600000).toISOString()}}};
 assert.match(deriveAlertState(earlier,fresh,target).heroText,/全局重置已排期/);
 assert.equal(deriveAlertState({...earlier,nextScheduled:null},fresh,target).heroText,'全局重置已完成');
 assert.equal(deriveAlertState({latestCompleted:{time:new Date(target).toISOString(),resetType:'banked'}},fresh,target).heroText,'重置卡已发放');
 assert.match(deriveAlertState({}, {isExpired:true},target).heroText,/数据待更新/);
});

test('high-confidence deadline takes priority over window start; expiry is not completion',()=>{
 const end=Date.parse('2026-12-20T00:00:00Z');
 const nextScheduled={...schedule,confidence:0.99,scheduleConstraint:'deadline',
   scheduleWindow:{startAt:new Date(end-3600000).toISOString(),endAt:new Date(end).toISOString()}};
 const p={nextScheduled};
 const now=end-16*3600000;
 const state=deriveAlertState(p,fresh,now);
 assert.equal(state.tone,'upcoming');
 assert.equal(state.heroText,'全局重置将至 · ≥99%');
 assert.match(state.heroNote,/最晚于 12\/20 08:00 前（北京时间） · 距最晚时间 16小时00分00秒/);
 assert.equal(deriveAlertState(p,fresh,end).tone,'upcoming');
 assert.equal(deriveAlertState(p,{isExpired:true},now).tone,'upcoming');
 for(const confidence of [null,undefined,0.98,99,-1]){
   const weak=deriveAlertState({nextScheduled:{...nextScheduled,confidence}},fresh,now);
   assert.equal(weak.tone,'upcoming');
   assert.doesNotMatch(weak.heroText,/≥99%/);
 }
});

test('completion stays green across Beijing midnight for exactly 24 hours, including stale snapshots',()=>{
 const time='2026-12-19T23:59:00+08:00';
 const at=Date.parse(time);
 const p={latestCompleted:{time,resetType:'global'}};
 for(const isExpired of [true,false]){
   const status=offset=>deriveAlertState(p,{isExpired},at+offset);
   assert.equal(status(-1).tone,'idle');
   assert.equal(status(0).tone,'active');
   assert.equal(status(86399999).tone,'active');
   assert.equal(status(86400000).tone,'idle');
   assert.equal(status(86400000).latest.time,time);
 }
 assert.equal(deriveAlertState({...p,nextScheduled:{resetType:'global'}},fresh,at+100).tone,'upcoming');
});
