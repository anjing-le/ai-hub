// Presentation categories stay independent of the source's older category names.
export function rankingTracks(data) {
  const tracks = data?.tracks || [];
  const coding = tracks.find(t=>t.id==='coding');
  const assistant = tracks.find(t=>t.id==='assistant');
  return [
    {...coding,id:'coding',name:'编程开发',tone:'lavender',items:coding?.items || []},
    {id:'creative',name:'内容创作',tone:'yolk',groups:['writing','image','video'].map((id,i)=>({id,name:['写作','生图','生视频'][i],items:(tracks.find(t=>t.id===id)?.items || []).slice(0,3)}))},
    {...assistant,id:'assistant',name:'通用助理',tone:'sage',items:assistant?.items || []}
  ];
}
