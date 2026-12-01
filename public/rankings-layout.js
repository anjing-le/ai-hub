// Temporary design fixtures are separate from collected source snapshots.
export const RANKINGS_PREVIEW = false;
const fixture = (prefix,count) => Array.from({length:count},(_,i)=>({rank:i+1,name:`${prefix} ${String.fromCharCode(65+i)}`,score:Number((91.2-i*1.7).toFixed(1)),apiPrice:'$2 / $8'}));
const previewTracks = [
  {id:'coding',items:fixture('Code',6)},
  {id:'assistant',items:fixture('Assistant',5)},
  {id:'writing',items:fixture('文稿',6)},
  {id:'image',items:fixture('画布',5)},
  {id:'video',items:fixture('光影',4)}
];
export function rankingTracks(data, preview=RANKINGS_PREVIEW) {
  const tracks = preview ? previewTracks : data?.tracks || [];
  const coding = tracks.find(t=>t.id==='coding');
  const assistant = tracks.find(t=>t.id==='assistant');
  return [
    {...coding,id:'coding',name:'编程开发',tone:'lavender',mock:preview,items:coding?.items || []},
    {...assistant,id:'assistant',name:'通用助理',tone:'sage',mock:preview,items:assistant?.items || []},
    {id:'creative',name:'内容创作',tone:'yolk',mock:preview,groups:['writing','image','video'].map((id,i)=>({id,name:['写作','生图','生视频'][i],items:tracks.find(t=>t.id===id)?.items || []}))}
  ];
}
