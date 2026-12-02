import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildPrimaryRankings} from '../scripts/lib/primary-rankings.mjs';
const read=async p=>JSON.parse(await readFile(p,'utf8'));
const review=await read('config/ranking-primary-sources.json');
const collection=await read('public/data/source-collection.json');
const refs={eq:collection.records.eq,eqCheckedAt:collection.evidence['eqbench-writing'].retrievedAt,prices:await read('public/data/rankings-llmstats.json')};
test('primary boards preserve reviewed order, variants and provenance without scoring',()=>{
 const out=buildPrimaryRankings(review,refs);
 for(const t of out.tracks){assert.ok(t.items.length<=8);for(const [i,item]of t.items.entries()){assert.equal(item.rank,i+1);assert.equal(item.evidence.length,1);assert.equal(item.evidence[0].sourceId,t.sourceId);assert.ok(!('score'in item));assert.ok(!('weight'in item.evidence[0]));assert.equal(item.destinationUrl,null);}}
 const coding=out.tracks[0];assert.ok(coding.items.some(x=>x.name==='Claude Opus 5.5 (Max)'));assert.ok(coding.items.some(x=>x.name==='Claude Opus 5.5 (High)'));
});
test('review time never replaces source update date and missing prices stay missing',()=>{
 const out=buildPrimaryRankings(review,refs,'2099-01-01T00:00:00Z');
 assert.equal(out.syncedAt,review.reviewedAt);assert.equal(out.tracks[1].sourceUpdatedOn,'2026-11-22');
 const argon=out.tracks[1].items.find(x=>x.name.includes('Argon'));assert.equal(argon.apiPrice,null);
 assert.equal(out.tracks[2].checkedAt,review.tracks[2].checkedAt);assert.equal(out.tracks[4].items[0].name,review.tracks[4].items[0].name);
 assert.ok(out.tracks.slice(2).every(t=>t.items.every(x=>x.apiPrice===null)));
});

test('writing and video follow task-specific reviewed boards without manufacturing preferred ranks',()=>{
 const out=buildPrimaryRankings(review,refs);
 const writing=out.tracks.find(t=>t.id==='writing');
 assert.match(writing.sourceUrl,/industry-writing-and-literature-and-language$/);
 assert.equal(writing.items[0].name,'Gemini 4 Carbon (High)');
 const video=out.tracks.find(t=>t.id==='video');
 assert.equal(video.sourceId,'megaton-video');
 assert.equal(video.items[0].name,'Seedance 2.5');
 assert.equal(video.items[3].name,'Seedance 2.0');
 assert.equal(video.sourceUpdatedOn,'2026-11-03');
 const later={...review,reviewedAt:'2099-01-01T00:00:00Z'};
 const rebuilt=buildPrimaryRankings(later,refs);
 assert.equal(rebuilt.tracks[0].checkedAt,review.tracks[0].checkedAt);
 assert.equal(rebuilt.tracks[4].sourceUpdatedOn,'2026-11-03');
});
