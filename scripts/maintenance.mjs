import {readFile,writeFile,mkdir,rename,unlink} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {validateMaintenance,dueJobs,recordResult} from './lib/maintenance.mjs';
const config=validateMaintenance(JSON.parse(await readFile('config/maintenance.json','utf8')));
const dir='.maintenance';await mkdir(dir,{recursive:true,mode:0o700});
const readState=async()=>{try{return JSON.parse(await readFile(dir+'/state.json','utf8'));}catch(e){if(e.code==='ENOENT')return {jobs:{}};throw e;}};
const saveState=async state=>{await writeFile(dir+'/state.json.tmp',JSON.stringify(state,null,2),{mode:0o600});await rename(dir+'/state.json.tmp',dir+'/state.json');};
const [action='plan',id,outcome]=process.argv.slice(2);
if(['record','published','unlock'].includes(action)){
 const lock=JSON.parse(await readFile(dir+'/lock.json','utf8'));
 if(!process.env.AI_HUB_RUN_TOKEN||process.env.AI_HUB_RUN_TOKEN!==lock.token)throw Error('本轮锁凭据不匹配，不得修改运行状态');
}
if(action==='plan'){
 const state=await readState();console.log(JSON.stringify({revision:config.revision,enabled:config.enabled,tickMinutes:config.tickMinutes,healthPublishMinutes:config.healthPublishMinutes,lastPublishedAt:state.lastPublishedAt||null,due:dueJobs(config,state),restricted:config.jobs.filter(j=>!j.enabled).map(j=>({id:j.id,notes:j.notes}))},null,2));
}else if(action==='lock'){
 const token=randomUUID();await writeFile(dir+'/lock.json',JSON.stringify({token,createdAt:new Date().toISOString()}),{flag:'wx',mode:0o600});console.log(token);
}else if(action==='record')await saveState(recordResult(config,await readState(),id,outcome));
else if(action==='published'){
 if(!/^[a-f0-9]{40}$/i.test(id||''))throw Error('需要已核验线上commit SHA');
 await saveState({...await readState(),lastPublishedAt:new Date().toISOString(),lastPublishedCommit:id});
}else if(action==='unlock')await unlink(dir+'/lock.json');
else throw Error('支持 plan / lock / record <id> <success|failure> / published <verified-commit> / unlock');
