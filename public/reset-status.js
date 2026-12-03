const dateKey = value => new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value));
const clock = value => new Intl.DateTimeFormat('zh-CN', {timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(value));
const typeLabel = type => type === 'banked' ? '重置卡' : type === 'global_and_banked' ? '全局 + 重置卡' : '全局重置';
export function formatCountdown(ms) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(seconds / 3600);
  return `${hours}小时${String(Math.floor(seconds % 3600 / 60)).padStart(2,'0')}分${String(seconds % 60).padStart(2,'0')}秒`;
}
export function deriveAlertState(prod, freshness, nowMs) {
  const latest = prod.latestCompleted || prod.latestGlobal || prod.latestBanked;
  const schedule = prod.nextScheduled;
  const start = Date.parse(schedule?.scheduleWindow?.startAt || '');
  const end = Date.parse(schedule?.scheduleWindow?.endAt || '');
  const activePending = schedule && (!Number.isFinite(end) || nowMs < end) ? schedule : null;
  const activeElapsed = schedule && Number.isFinite(end) && nowMs >= end ? schedule : prod.latestElapsedSchedule || null;
  const base = {activePending,activeElapsed,latest};
  const staleNote = freshness.isExpired ? ' · 数据待更新' : '';
  if (activePending) {
    if (!Number.isFinite(end)) return {...base,tone:'warn',heroText:'有重置计划，时间待定',heroNote:`${typeLabel(schedule.resetType)}${staleNote}`};
    const isWindow = Number.isFinite(start) && start < end;
    const beforeWindow = isWindow && nowMs < start;
    const target = beforeWindow ? start : end;
    const prefix = beforeWindow ? '距预计时段开始' : isWindow ? '距预计时段结束' : schedule.scheduleConstraint === 'deadline' ? '距预计截止时间' : '距预计重置';
    const timeText = isWindow ? `${clock(start)} ～ ${clock(end)}` : clock(end);
    return {...base,tone:'warn',heroText:beforeWindow ? '有重置计划，尚未到预计时段' : isWindow ? '预计时段内，尚未确认重置' : '有重置计划，尚未确认',heroNote:`${prefix} ${formatCountdown(target-nowMs)} · 预计 ${timeText}（北京时间） · ${typeLabel(schedule.resetType)}${staleNote}`};
  }
  if (activeElapsed) {
    const elapsedTarget = Date.parse(activeElapsed.scheduleWindow?.endAt || '');
    const elapsedNote = Number.isFinite(elapsedTarget) && nowMs >= elapsedTarget
      ? `预计 ${clock(elapsedTarget)}（北京时间） · 已过 ${formatCountdown(Math.floor((nowMs-elapsedTarget)/1000)*1000)} · 尚无完成确认`
      : '尚无完成确认，到点不代表已完成重置';
    return {...base,tone:'warn',heroText:'预计时间已过，尚未确认重置',heroNote:`${elapsedNote}${staleNote}`};
  }
  if (freshness.isExpired) return {...base,tone:'expired',heroText:'数据已过期，重置状态待核实',heroNote:''};
  if (latest?.time && dateKey(latest.time) === dateKey(nowMs)) return {...base,tone:'active',heroText:latest.resetType === 'banked'?'今日已确认发放重置卡':'今日已确认重置',heroNote:''};
  return {...base,tone:'idle',heroText:'今日暂无重置确认',heroNote:'暂无新的重置计划'};
}
