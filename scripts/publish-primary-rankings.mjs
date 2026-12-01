import {readFile,writeFile,rename} from 'node:fs/promises';
import {buildPrimaryRankings} from './lib/primary-rankings.mjs';
const read=async p=>JSON.parse(await readFile(p,'utf8'));
const [review,collection,prices]=await Promise.all([read('config/ranking-primary-sources.json'),read('public/data/source-collection.json'),read('public/data/rankings-llmstats.json')]);
const out=buildPrimaryRankings(review,{eq:collection.records.eq,eqCheckedAt:collection.evidence['eqbench-writing'].retrievedAt,prices});
await writeFile('public/data/rankings-curated.json.tmp',JSON.stringify(out)+'\n');
await rename('public/data/rankings-curated.json.tmp','public/data/rankings-curated.json');
console.log(out.tracks.map(t=>`${t.id}: ${t.sourceId}, ${t.items.length} records; #1 ${t.items[0].name}`).join('\n'));
