export function fmtTime(ts) {
const d = new Date(ts); const pad = (n) => (n < 10? '0' + n: '' + n)
return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + pad(d.getHours()) + ':' + pad(d.getMinutes())
}
export function fmtClock(ts) {
const d = new Date(ts); const pad = (n) => (n < 10? '0' + n: '' + n)
return pad(d.getHours()) + ':' + pad(d.getMinutes())
}
export function fmtDateInput(ts) {
const d = new Date(ts); const pad = (n) => (n < 10? '0' + n: '' + n)
return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
}
export function phaseOf(g, now) {
if (now >= g.startTime && now <= g.startTime + 4 * 60 * 60 * 1000 && g.status!== 'ended' && g.status!== 'settled') return 'playing'
if (g.stats.formed) return 'formed'
return 'recruiting'
}
export const PHASE_META = {
playing: { text: '正在踢 · 可接波', cls: 'tag-orange', color: '#e67e22'},
formed: { text: '已成局', cls: 'tag-green', color: '#1a7f4b'},
recruiting: { text: '还差人成局', cls: 'tag-grey', color: '#78909c'},
}
export const CHECKIN_REASONS = {
ok: '签到成功', already: '你已签到过', too_far: '距离不够', too_early: '签到还没开启', closed: '签到已关闭（已过结算时刻）', cancelled: '本场已取消', no_location: '没拿到定位', no_game: '找不到这场球局',
}
export function shareText(game, snapshot) {
const when = fmtTime(game.startTime)
if (snapshot.kind === 'live') return `${game.location.name} ${when} · ${game.teamSize}人制\n已到场 ${snapshot.arrived} 人 · 已凑满 ${snapshot.fullTeams} 队 · 下一队还差 ${snapshot.needed} 人\n（快照，点进页面看实时人数）`
return `${game.location.name} ${when} · ${game.teamSize}人制\n已报名 ${snapshot.confirmed} 人 / 成局门槛 ${snapshot.threshold} 人${snapshot.formed? ' · 已成局': ' · 还差 ' + Math.max(0, snapshot.threshold - snapshot.confirmed) + ' 人'}\n${game.note? '备注：' + game.note + '\n': ''}（快照，点进页面看实时人数）`
}
