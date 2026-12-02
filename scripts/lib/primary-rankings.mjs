import assert from 'node:assert/strict';

export function buildPrimaryRankings(review, references, assembledAt = new Date().toISOString()) {
  assert.deepEqual(review.tracks.map(t => t.id), ['coding','assistant','writing','image','video']);
  const priceItems = references.prices.tracks.flatMap(t => t.items);
  const tracks = review.tracks.map(track => {
    const sourceItems = track.snapshot === 'eq' ? references.eq : track.items;
    assert.ok(sourceItems?.length, `${track.id}: missing reviewed records`);
    const items = sourceItems.slice(0,8).map((item,i) => {
      const price = ['coding','assistant'].includes(track.id) && item.priceModel
        ? priceItems.find(p => p.name === item.priceModel)?.apiPrice || null : null;
      const sourceName = item.name;
      const name = track.id === 'writing' ? ({'gpt-6-astra':'GPT-6 Astra','kimi-k3.1-pro':'Kimi K3.1 Pro','claude-fable-5-1':'Claude Fable 5.1','claude-opus-5':'Claude Opus 5','gpt-6-sol':'GPT-6 Sol','kimi-k3':'Kimi K3','claude-opus-5-5':'Claude Opus 5.5'}[sourceName] || sourceName) : sourceName;
      return {name,sourceName,rank:i+1,sourceRank:i+1,apiPrice:price,priceSourceId:price?'llmstats':null,
        preliminary:!!item.preliminary,rankRange:item.rankRange||null,destinationUrl:null,
        evidence:[{sourceId:track.sourceId,url:track.sourceUrl,rank:i+1,checkedAt:track.snapshot==='eq'?references.eqCheckedAt:(track.checkedAt || review.reviewedAt)}]};
    });
    return {id:track.id,name:track.name,sourceId:track.sourceId,sourceUrl:track.sourceUrl,
      sourceUpdatedOn:track.sourceUpdatedOn,checkedAt:track.snapshot==='eq'?references.eqCheckedAt:(track.checkedAt || review.reviewedAt),scope:track.scope,items};
  });
  return {version:1,dataMode:'primary_source_reference',syncedAt:review.reviewedAt,assembledAt,displayTimeZone:'Asia/Shanghai',
    method:'Each direction follows one explicit primary leaderboard; no cross-source weights or alphabetic tie-breaking.',
    limitations:['Source rank is not an independent evaluation by this site. Source update date and review date are distinct.',
      'Arena coding/text pages currently report 2026-11-22; fetched/reviewed today does not mean leaderboard updated today.',
      'Video follows the reviewed Megaton Video Index (updated 2026-11-03), not AA/Arena preference voting; Seedance 2.0 is fourth on that board.',
      'AA and Arena are manually reviewed snapshots; no scheduled scraping or authenticated commercial data integration has been enabled.',
      'Writing follows Arena Writing, Literature, & Language, not its Creative Writing filter or EQ-Bench; it is not a Chinese-writing overall ranking.',
      'Megaton is a manually reviewed public snapshot. Its report, leaderboard and methodology dates differ; review today does not make those results new.'],tracks};
}
