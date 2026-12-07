// Compare business contents, not collection/check timestamps or HTML hashes.
const volatile=new Set(['syncedAt','retrievedAt','checkedAt','assembledAt','collectedAt','updatedAt','sourceGeneratedAt','sha256']);
export function businessValue(value){
 if(Array.isArray(value))return value.map(businessValue);
 if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().filter(k=>!volatile.has(k)).map(k=>[k,businessValue(value[k])]));
 return value;
}
export function sameBusiness(a,b){
 try{return JSON.stringify(businessValue(JSON.parse(a)))===JSON.stringify(businessValue(JSON.parse(b)));}catch{return a===b;}
}
export function reportMarkdown(r){
 const lines=[`# AI小星站执行记录 · ${r.startedAt}`,``, `结果：${r.status}`,`规则版本：${r.revision||'未读取'}`,`代码：${r.codeCommit||'未读取'}`];
 for(const j of r.jobs||[])lines.push(`- ${j.id}：${j.outcome}${j.error?'；'+j.error:''}${j.failures?.length?'；来源失败：'+j.failures.map(x=>x.sourceId).join('、'):''}`);
 if(r.publication)lines.push(`发布：${r.publication.commit}；线上验收：${r.publication.verified?'通过':'待验收'}`);
 if(r.reason)lines.push(`说明：${r.reason}`);
 if(r.data)lines.push(`数据：${JSON.stringify(r.data)}`);
 lines.push(`结束：${r.finishedAt||'执行中'}`);
 return lines.join('\n')+'\n';
}
