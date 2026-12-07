import test from 'node:test';
import assert from 'node:assert/strict';
import {parseGeneral,parseCoding,parseMedia,parseWriting} from '../scripts/lib/llmstats.mjs';
const model='<a href="/models/model-a"><span>Model A</span></a>';
test('general table uses objective table columns; missing prices remain unknown',()=>{
 const html=`<table><caption>LLM Stats Score</caption><tr><th>${model}</th>${['Vendor',90,80,70,10000,2,8].map(v=>`<td>${v}</td>`).join('')}</tr></table>`;
 assert.equal(parseGeneral(html)[0].apiPrice,'$2 / $8');
 assert.equal(parseGeneral(html.replace('<td>2</td>','<td>—</td>'))[0].apiPrice,null);
});
test('coding parser chooses ranked table instead of editorial recommendations',()=>{
 const html=`<table>Model Best for<tr><td>${model.replaceAll('model-a','editorial').replaceAll('Model A','Editorial')}</td></tr></table><table>Rating conservative<tr><td>${model}</td></tr></table>`;
 assert.equal(parseCoding(html,[])[0].name,'Model A');assert.throws(()=>parseCoding('<html>Login</html>',[]));
});
test('media parser reads JSON only, preserving true order rather than capsule order',()=>{
 const media=[{name:'Second',model_id:'b',rank:2},{name:'First',model_id:'a',rank:1}];
 const html=`<script>self.__next_f.push(${JSON.stringify([1,'x:{"topModels":'+JSON.stringify(media)+'}'])})</script>`;
 assert.deepEqual(parseMedia(html).map(m=>m.name),['First','Second']);
 assert.throws(()=>parseMedia('<script>alert("not data")</script>'));
});
test('media parser resolves public Flight model references without executing page scripts',()=>{
 const models=[{name:'Second',rank:2,model_id:'b'},{name:'First',rank:1,model_id:'a'}];
 const record=['$','$component',null,{children:['$','$table',null,{initialModels:models}]}];
 const flight='36:'+JSON.stringify(record)+'\n37:'+JSON.stringify({topModels:['$36:props:children:props:initialModels:0','$36:props:children:props:initialModels:1']});
 const html=`<script>self.__next_f.push(${JSON.stringify([1,flight])})</script>`;
 assert.deepEqual(parseMedia(html).map(x=>x.name),['First','Second']);
 assert.throws(()=>parseMedia(html.replace('36:', '99:')));
});
test('writing uses declared source rank and retains verification flags, without public scores',()=>{
 const out=parseWriting({schemaVersion:1,records:[{rank:2,model:'B',modelId:'b',verifiedByLlmStats:false},{rank:1,model:'A',modelId:'a',verifiedByLlmStats:true}]});
 assert.equal(out[0].name,'A');assert.equal(out[1].verifiedBySource,false);assert.ok(!('score' in out[0]));assert.throws(()=>parseWriting({schemaVersion:2,records:[]}));
});
