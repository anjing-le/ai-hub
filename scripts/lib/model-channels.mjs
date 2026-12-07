import {text,cleanUrl,idFor} from './curation.mjs';
const decode=s=>text(String(s||'').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1')).replace(/&apos;/g,"'");
const tag=(body,name)=>body.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)<\\/${name}>`,'i'))?.[1]||'';
export function modelReleaseKey(item){
 if(item.releaseKind==='provider_availability')return null;
 const match=item.title.match(/^MiniMax\s*(?:发布|推出|上线)?\s*((?:M|H)\d+(?:\.\d+)?(?:[- ](?:Flash|Pro|Mini|Preview))?)(?=[\s:：模型，,]|$)/i);
 return match?'minimax-'+match[1].toLowerCase().replace(/\s+/g,'-'):null;
}
export function isProjectHomepage(raw){
 try{const u=new URL(raw);if(u.hostname==='huggingface.co'&&u.pathname.startsWith('/blog/'))return false;
 return /^(?:github\.com|huggingface\.co)$/.test(u.hostname)&&/^\/(?:datasets\/|spaces\/)?[^/]+\/[^/]+\/?$/.test(u.pathname);
 }catch{return false;}
}
const row=(source,title,url,date,kind='model_announcement')=>({
 id:`${source.id}-${idFor(url)}`,title,originalUrl:url,canonicalUrl:url,sourceId:source.id,sourceName:source.name,
 sourceRank:1,track:'models',publishedAt:date&&Number.isFinite(Date.parse(date))?new Date(date).toISOString():null,
 dateLabel:null,timePrecision:date?'original_instant':null,releaseKind:kind
});
export function parseModelChannel(body,source){
 if(source.format==='minimax-index'){
  const items=[];
  for(const [,attrs,content]of body.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)){
   const url=cleanUrl(attrs.match(/href="([^"]+)"/i)?.[1]);
   if(!url||!url.startsWith('https://www.minimax.io/blog/'))continue;
   const title=decode(tag(content,'h2')),date=decode(tag(content,'time'));
   if(!title||!date||!/MiniMax\s+(M\d|H\d|Music\s+\d|Speech\s+\d)/i.test(title)||/Forge|behind|benchmark|what.s next|cryptanalysis/i.test(title))continue;
   const ms=Date.parse(date+' UTC');if(!Number.isFinite(ms))continue;
   const item=row(source,title,url,null);item.dateLabel=new Date(ms).toISOString().slice(0,10);item.timePrecision='original_day';
   if(/MiniMax M4:/.test(title))item.title='MiniMax 发布 M4：原生多模态模型，百万 token 上下文';
   items.push(item);
  }
  if(!items.length)throw Error('MiniMax: no dated public release entries');
  return items;
 }
 const entries=[...body.matchAll(source.format==='atom'?/<entry\b[^>]*>([\s\S]*?)<\/entry>/gi:/<item\b[^>]*>([\s\S]*?)<\/item>/gi)];
 if(!entries.length)throw Error(`${source.id}: no public feed entries`);
 return entries.flatMap(([,entry])=>{
  const title=decode(tag(entry,'title'));
  const url=cleanUrl(source.format==='atom'?entry.match(/<link\b[^>]*href="([^"]+)"/i)?.[1]:decode(tag(entry,'link')));
  if(!url||!title)return [];
  if(source.format==='atom'){
   if(!/^https:\/\/vercel.com\/changelog\//.test(url)||!/now available/i.test(title)||!/AI Gateway|Token Pass/i.test(title))return [];
   const name=title.replace(/\s+(?:is\s+)?now available[\s\S]*/i,'');
   const item=row(source,`Vercel 上架 ${name}（模型接入动态）`,url,null,'provider_availability');
   // Atom updated is not necessarily the original publication date.
   item.feedUpdatedAt=decode(tag(entry,'updated'))||null;return [item];
  }
  if(!/^https:\/\/huggingface.co\/blog\//.test(url)||!/\b(model|LLM|VLM|Qwen|Molmo|Granite|Nemotron|MiniMax|GLM|DeepSeek)\b|Introducing|Welcome|Meet|Announcing/i.test(title)||/benchmark|evaluat|engineering|configuration|leaderboard|training|state of|review|lesson/i.test(title))return [];
  const date=decode(tag(entry,'pubDate'));if(!Number.isFinite(Date.parse(date)))return [];
  const item=row(source,title,url,date);
  if(/Welcome Qwen 4/i.test(title))item.title='千问发布 Qwen4-35B-A3B：多模态 MoE 模型与百万上下文';
  if(/^Molmo 3:/i.test(title))item.title='Ai2 发布 Molmo 3：支持 3D 理解与定位的开放视觉语言模型';
  if(/^Ash:/i.test(title))item.title='Multiverse Computing 发布 Ash：面向边缘设备的物理 AI 模型';
  if(/^Granite Docling V2:/i.test(title))item.title='IBM 发布 Granite Docling V2：面向文档转换的小型视觉语言模型';
  return [item];
 });
}
