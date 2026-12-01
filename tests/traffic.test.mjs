import test from 'node:test';
import assert from 'node:assert/strict';
import {trafficWindow,createSnapshot,HOUR} from '../scripts/lib/traffic.mjs';
import {validTraffic,heatLevel,trendPaths} from '../public/traffic.js';
const now=Date.parse('2026-12-01T04:17:00Z');
const window=trafficWindow(now);
const row=(offset,visits)=>({dimensions:{ts:new Date(window.start+offset).toISOString()},sum:{visits},avg:{sampleInterval:1}});
test('query window is exactly 24 complete hours; bins preserve visits across Beijing midnight',()=>{
 const d=createSnapshot([row(0,2),row(15*60000,3),row(16*HOUR,4),row(23*HOUR+45*60000,1)],window,now);
 assert.equal(window.end,Date.parse('2026-12-01T04:00:00Z'));
 assert.equal(d.hourly[0].visits,5);assert.equal(d.hourly[16].visits,4);assert.equal(d.hourly[23].visits,1);assert.equal(d.totalVisits,10);assert.equal(d.hourly[1].visits,0);assert.ok(validTraffic(d,now));
});
test('missing or malformed provider data must not become a valid zero',()=>{
 assert.throws(()=>createSnapshot(undefined,window,now));assert.throws(()=>createSnapshot([row(24*HOUR,1)],window,now));assert.throws(()=>createSnapshot([{dimensions:{ts:'bad'},sum:{visits:1}}],window,now));
 assert.equal(createSnapshot([],window,now).totalVisits,0);
});
test('stale, inconsistent and wrong-host snapshots are rejected',()=>{
 const d=createSnapshot([row(0,2)],window,now);
 assert.equal(validTraffic(d,now+3*HOUR),false);assert.equal(validTraffic({...d,totalVisits:8},now),false);assert.equal(validTraffic({...d,host:'anjing.cc'},now),false);
 assert.equal(validTraffic({...d,hourly:d.hourly.map((h,i)=>i===2?{...h,visits:-1}:h)},now),false);
});
test('flame boundaries distinguish valid zero from unavailable data',()=>{
 assert.equal(heatLevel(null),'unavailable');assert.equal(heatLevel(0),'quiet');assert.equal(heatLevel(99),'low');assert.equal(heatLevel(100),'warm');assert.equal(heatLevel(999),'warm');assert.equal(heatLevel(1000),'high');
});
test('trend uses true hourly values, fixed zero baseline, and no invented wiggles',()=>{
 const flat=trendPaths(Array(24).fill(0));assert.ok(!/NaN|Infinity/.test(flat.line));assert.equal((flat.line.match(/,72.00/g)||[]).length,24);
 const peak=Array(24).fill(0);peak[10]=10;assert.ok(trendPaths(peak).line.includes(',16.00'));assert.throws(()=>trendPaths([1,2]));
});
