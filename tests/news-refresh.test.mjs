import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
const source = app.slice(app.indexOf('let updatesRefreshing = false;'), app.indexOf('void refreshUpdatesSnapshot();'));
const snapshot = (syncedAt, titles=[]) => ({syncedAt, tracks:Object.fromEntries(['hot','models','products'].map(key=>[key,{items:key==='models'?titles.map(title=>({title})):[]}]))});
function setup(old, payload, options={}) {
 const renders=[];
 const context=vm.createContext({document:{hidden:false},updatesState:{status:'ready',data:old},panel:{querySelector:()=>({})},expandedColumns:new Map([['news','updates']]),renderUpdatesUnified:(slot,open)=>renders.push(open),fetch:async(url,init)=>{assert.equal(url,'/data/updates-curated.json');assert.equal(init.cache,'no-store');if(options.error)throw Error('offline');return {ok:options.ok!==false,json:async()=>payload};},AbortSignal});
 vm.runInContext(source,context);
 return {context,renders,run:()=>vm.runInContext('refreshUpdatesSnapshot()',context)};
}
test('open page replaces empty embedded models with newly published snapshot while keeping expansion',async()=>{
 const old=snapshot('2026-12-07T01:00:00Z');
 const next=snapshot('2026-12-07T08:44:00Z',['MiniMax M4']);
 const s=setup(old,next);await s.run();assert.equal(s.context.updatesState.data,next);assert.deepEqual(s.renders,[true]);
 await s.run();assert.equal(s.renders.length,1);
});
test('offline, malformed and older responses never erase the visible news',async()=>{
 const old=snapshot('2026-12-07T08:44:00Z',['MiniMax M4']);
 for(const [payload,options] of [[{},{}],[snapshot('2026-12-06T00:00:00Z'),{}],[null,{error:true}],[null,{ok:false}]]) {
  const s=setup(old,payload,options);await s.run();assert.equal(s.context.updatesState.data,old);assert.equal(s.renders.length,0);
 }
});
test('hidden tabs defer refreshing until visible',async()=>{
 const old=snapshot('2026-12-07T01:00:00Z');const next=snapshot('2026-12-07T08:44:00Z',['MiniMax M4']);
 const s=setup(old,next);s.context.document.hidden=true;await s.run();assert.equal(s.context.updatesState.data,old);
 s.context.document.hidden=false;await s.run();assert.equal(s.context.updatesState.data,next);
});
