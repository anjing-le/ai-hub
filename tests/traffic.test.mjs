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
test('historical fallback remains validated and limited to seven days',()=>{
 const d=createSnapshot([row(0,2)],window,now);
 assert.equal(validTraffic(d,now+4*HOUR),false);
 assert.equal(validTraffic(d,now+4*HOUR,true),true);
 assert.equal(validTraffic(d,now+8*24*HOUR,true),false);
 assert.equal(validTraffic({...d,totalVisits:999},now+4*HOUR,true),false);
 assert.equal(validTraffic({...d,expiresAt:d.generatedAt},now,true),false);
});
test('UI retains historical data with a cutoff label and recovers without closing',async()=>{
 const {default:vm}=await import('node:vm');
 const {readFile}=await import('node:fs/promises');
 let tickNow=now,offline=false;
 let payload=createSnapshot([row(0,2)],window,now);
 const nodes=new Map(),timers=[];
 function node(key){
  if(!nodes.has(key))nodes.set(key,{hidden:true,dataset:{},attrs:{},events:{},textContent:'',setAttribute(k,v){this.attrs[k]=v},toggleAttribute(k,v){this[k]=v},querySelector:node,matches(){return false},contains(){return true},addEventListener(k,fn){this.events[k]=fn}});
  return nodes.get(key);
 }
 const widget=node('.traffic-widget');
 const doc={hidden:false,querySelector:()=>widget,addEventListener(){}};
 const context={document:doc,window:{addEventListener(){}},localStorage:{getItem:()=>null,setItem(){}},Date:class extends Date{static now(){return tickNow}},Intl,AbortSignal,atob,setInterval(fn){timers.push(fn)},fetch:async()=>{if(offline)throw Error('offline');return{ok:true,json:async()=>payload}}};
 const source=(await readFile(new URL('../public/traffic.js',import.meta.url),'utf8')).replaceAll('export function','function');
 vm.runInNewContext(source,context);
 const settle=()=>new Promise(r=>setImmediate(r));
 await settle();assert.equal(node('.traffic-count').textContent,'2');
 widget.events.pointerenter({pointerType:'mouse'});
 tickNow+=4*HOUR;timers[0]();await settle();
 assert.equal(node('.traffic-count').textContent,'2');assert.equal(node('.traffic-chart').hidden,false);
 assert.equal(node('h2').textContent,'访问概况 · 最近统计');assert.equal(node('.traffic-freshness').hidden,false);assert.match(node('.traffic-freshness').textContent,/更新延迟/);
 tickNow+=61000;payload=createSnapshot([],trafficWindow(tickNow),tickNow);
 widget.events.pointerenter({pointerType:'mouse'});await settle();
 assert.equal(node('.traffic-count').textContent,'0');assert.equal(node('h2').textContent,'访问概况 · 近24小时');assert.equal(node('.traffic-freshness').hidden,true);assert.equal(node('.traffic-card').hidden,false);
 offline=true;tickNow+=61000;widget.events.pointerenter({pointerType:'mouse'});await settle();assert.equal(node('.traffic-count').textContent,'0');
});
