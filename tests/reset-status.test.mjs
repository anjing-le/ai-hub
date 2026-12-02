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
 assert.equal(state.heroText,'距预计重置 0小时00分02秒');assert.match(state.heroNote,/12\/02 08:00/);
});
test('exact endpoint and later wait for confirmation, never claim completion',()=>{
 for(const now of [target,target+1000])assert.equal(deriveAlertState(prod,fresh,now).heroText,'预计时间已到，等待确认');
 const complete={latestCompleted:{time:new Date(target+1000).toISOString(),resetType:'global'}};
 assert.equal(deriveAlertState(complete,fresh,target+2000).heroText,'今日已完成重置');
 assert.equal(deriveAlertState({...complete,nextScheduled:schedule},fresh,target+2000).tone,'warn');
});
test('a schedule window counts to start then to end',()=>{
 const p={nextScheduled:{...schedule,scheduleWindow:{startAt:new Date(target).toISOString(),endAt:new Date(target+3600000).toISOString()}}};
 assert.match(deriveAlertState(p,fresh,target-1000).heroText,/距预计时段开始/);
 assert.match(deriveAlertState(p,fresh,target).heroText,/距预计时段结束/);
 assert.match(deriveAlertState(p,fresh,target+3600000).heroText,/等待确认/);
});
test('expired snapshots retain known schedule with a clear freshness warning',()=>{
 assert.match(deriveAlertState(prod,{isExpired:true},target-1000).heroNote,/数据待更新/);
 assert.match(deriveAlertState(prod,{isExpired:true},target).heroText,/等待确认/);
 assert.equal(deriveAlertState({},fresh,target).heroText,'暂无排期预警');
});

test('elapsed schedules show the Beijing target and time since due without asserting completion',()=>{
 const p={nextScheduled:null,latestElapsedSchedule:schedule};
 const state=deriveAlertState(p,fresh,target+(2*3600+39*60+49)*1000);
 assert.equal(state.heroText,'预计时间已到，等待确认');
 assert.match(state.heroNote,/12\/02 08:00/);assert.match(state.heroNote,/已过 2小时39分49秒/);assert.match(state.heroNote,/尚无完成确认/);
 assert.doesNotMatch(state.heroNote,/已完成重置/);
 assert.match(deriveAlertState(p,{isExpired:true},target+1000).heroNote,/数据待更新/);
});
