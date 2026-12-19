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
    const deadline = schedule.scheduleConstraint === 'deadline';
    const isWindow = !deadline && Number.isFinite(start) && start < end;
    const beforeWindow = isWindow && nowMs < start;
    const target = beforeWindow ? start : end;
    const prefix = deadline ? '距最晚时间' : beforeWindow ? '距时段开始' : isWindow ? '距时段结束' : '倒计时';
    const timeText = deadline ? `最晚于 ${clock(end)} 前` : isWindow ? `预计 ${clock(start)} ～ ${clock(end)}` : `预计 ${clock(end)}`;
    const {confidence} = schedule;
    const known = Number.isFinite(confidence) && confidence >= 0 && confidence <= 1;
    const strong = known && confidence >= 0.99 && !freshness.isExpired;
    const chance = known ? ` · ${confidence >= 0.99 ? '≥99%' : Math.floor(confidence * 100) + '%'}` : '';
    const label = typeLabel(schedule.resetType);
    const heroText = strong ? `${label}将至${chance}` : `${label}已排期${chance}`;
    return {...base,tone:strong ? 'upcoming' : 'warn',heroText,
      heroNote:`${timeText}（北京时间） · ${prefix} ${formatCountdown(target-nowMs)}${staleNote}`};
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
