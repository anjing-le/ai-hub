import assert from 'node:assert/strict';
export function text(html) {
  return html.replace(/<!--[\s\S]*?-->/g,'').replace(/<[^>]*>/g,' ').replace(/&#x([0-9a-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16))).replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&apos;|&#39;/g,"'").replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/\s+/g,' ').trim();
}
export function tableRows(html, marker) {
  const tables=html.match(/<table\b[\s\S]*?<\/table>/g)||[];
  const table=tables.find(t=>text(t).includes(marker));
  assert.ok(table,`Missing expected table: ${marker}`);
  return [...table.matchAll(/<tr\b[\s\S]*?<\/tr>/g)].map(m=>m[0]).filter(r=>r.includes('/models/'));
}
export function modelCell(row) {
  const match=row.match(/<a\b[^>]*href="(\/models\/[^"?#]+)"[^>]*>([\s\S]*?)<\/a>/);
  assert.ok(match,'Missing model identity');
  const name=text(match[2]);assert.ok(name&&name.length<180,'Invalid model name');
  return {name,canonicalUrl:`https://llm-stats.com${match[1]}`,modelId:match[1].split('/').pop()};
}
export function parseGeneral(html) {
  return tableRows(html,'LLM Stats Score').slice(0,8).map((row,i)=>{
    const item=modelCell(row), cells=[...row.matchAll(/<(td|th)\b[^>]*>([\s\S]*?)<\/(?:td|th)>/g)].map(m=>text(m[2]));
    assert.ok(cells.length>=8,'General table columns changed');
    const input=Number(cells[6]),output=Number(cells[7]);
    return {...item,rank:i+1,sourceRank:i+1,apiPrice:cells[6]!==''&&cells[7]!==''&&Number.isFinite(input)&&Number.isFinite(output)?`$${input} / $${output}`:null};
  });
}
export function parseCoding(html,priceItems) {
  const prices=new Map(priceItems.map(i=>[i.modelId,i.apiPrice]));
  return tableRows(html,'Rating conservative').slice(0,8).map((row,i)=>{
    const item=modelCell(row);return {...item,rank:i+1,sourceRank:i+1,apiPrice:prices.get(item.modelId)||null};
  });
}
export function parseMedia(html) {
  let flight='';
  for(const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)) {
    const code=match[1].trim();
    if(!code.startsWith('self.__next_f.push('))continue;
    const json=code.slice('self.__next_f.push('.length).replace(/;$/,'');
    try { const part=JSON.parse(json.slice(0,-1));if(part[0]===1&&typeof part[1]==='string')flight+=part[1]; } catch {}
  }
  const marker='"topModels":';const offset=flight.indexOf(marker);assert.ok(offset>=0,'Missing media ranking data');
  const start=flight.indexOf('[',offset+marker.length);let depth=0,quoted=false,escaped=false,end=-1;
  for(let i=start;i<flight.length;i++) {
    const c=flight[i];if(quoted){if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c==='"')quoted=false;continue;}
    if(c==='"')quoted=true;else if(c==='[')depth++;else if(c===']'&&--depth===0){end=i+1;break;}
  }
  assert.ok(end>start,'Incomplete media ranking data');
  const rawItems=JSON.parse(flight.slice(start,end));assert.ok(Array.isArray(rawItems)&&rawItems.length,'Empty media ranking');
  const items=rawItems.map(item=>{
    if(typeof item!=='string')return item;
    const ref=item.match(/^\$([0-9a-f]+):props:children:props:initialModels:(\d+)$/i);
    assert.ok(ref,'Unsupported media data reference');
    const row=flight.split('\n').find(line=>line.startsWith(ref[1]+':'));
    assert.ok(row,'Missing media reference record');
    const node=JSON.parse(row.slice(row.indexOf(':')+1));
    assert.ok(Array.isArray(node)&&Array.isArray(node[3]?.children),'Invalid media reference component');
    const models=node[3].children[3]?.initialModels;
    assert.ok(Array.isArray(models)&&models[Number(ref[2])],'Missing referenced media model');
    return models[Number(ref[2])];
  });
  return items.sort((a,b)=>a.rank-b.rank).slice(0,8).map((item,i)=>{
    assert.ok(typeof item.name==='string'&&item.name.length>0&&Number.isSafeInteger(item.rank)&&item.rank>0,'Invalid media row');
    return {name:item.name,modelId:item.model_id,rank:i+1,sourceRank:item.rank,apiPrice:null};
  });
}
export function parseWriting(data) {
  assert.equal(data.schemaVersion,1);assert.ok(Array.isArray(data.records)&&data.records.length,'Writing records missing');
  return [...data.records].sort((a,b)=>a.rank-b.rank).slice(0,8).map((r,i)=>{
    assert.ok(typeof r.model==='string'&&Number.isSafeInteger(r.rank)&&r.rank>0,'Invalid writing row');
    return {name:r.model,modelId:r.modelId,rank:i+1,sourceRank:r.rank,apiPrice:null,verifiedBySource:r.verifiedByLlmStats===true};
  });
}
