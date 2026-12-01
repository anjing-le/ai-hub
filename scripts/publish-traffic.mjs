import { readFile } from 'node:fs/promises';
const token=process.env.GH_TOKEN;
if(!token)throw new Error('GH_TOKEN is required');
const repo=process.env.GITHUB_REPOSITORY || 'anjing-le/ai-hub';
if(repo!=='anjing-le/ai-hub')throw new Error('Unexpected publication repository');
const content=await readFile(process.env.TRAFFIC_OUTPUT || '/tmp/ai-hub-traffic.json','utf8');
const data=JSON.parse(content);
if(data.host!=='ai-hub.anjing.cc'||data.hourly?.length!==24||data.hourly.reduce((s,h)=>s+h.visits,0)!==data.totalVisits)throw new Error('Invalid publication snapshot');
async function api(path,method='GET',body){
 const r=await fetch(`https://api.github.com/repos/${repo}/${path}`,{method,headers:{Authorization:`Bearer ${token}`,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(20000)});
 if(r.status===404&&method==='GET')return null;
 if(!r.ok)throw new Error(`GitHub ${method} ${path}: HTTP ${r.status}`);
 return r.json();
}
const branch='traffic-data';
const ref=await api(`git/ref/heads/${branch}`);
const blob=await api('git/blobs','POST',{content,encoding:'utf-8'});
const tree=await api('git/trees','POST',{tree:[{path:'traffic.json',mode:'100644',type:'blob',sha:blob.sha}]});
const commit=await api('git/commits','POST',{message:'[CF-Pages-Skip] Refresh public hourly visit summary',tree:tree.sha,parents:ref?[ref.object.sha]:[]});
if(ref)await api(`git/refs/heads/${branch}`,'PATCH',{sha:commit.sha,force:false});
else await api('git/refs','POST',{ref:`refs/heads/${branch}`,sha:commit.sha});
console.log(`Published aggregate visits to ${branch}: ${commit.sha}`);
