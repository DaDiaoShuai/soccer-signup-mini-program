// store.js —— Web 版数据层（localStorage，不依赖 uniCloud 后端）
// 口径与小程序 miniprogram/utils/store.js 的 mock 层一致：
// 方法名与出入参结构尽量对齐，业务判定一律调用 rules.js，本层只负责存取与组装。
// 新增（小程序 mock 层缺、云端 service 有）：updateGame / cancelGame / endGame /
// proxyCheckin / exitOrganizer，以及读时懒结算 settleDue（开球+4h 到点自动记鸽/守约）。
import * as rules from './rules.js'

const STORAGE_KEY = 'soccer-signup-web-v1'
const CURRENT_USER_KEY = 'soccer-signup-web-current-user'
const VENUE_A = { name: '市体育中心足球场', poiId: 'venue_a', latitude: 31.2304, longitude: 121.4737 }
const VENUE_B = { name: '滨江公园笼式足球场', poiId: 'venue_b', latitude: 31.2401, longitude: 121.4902 }
export const SEED_VENUES = [VENUE_A, VENUE_B]

function clone(o) { return JSON.parse(JSON.stringify(o)) }
function todayAt(h, m) { const d = new Date(); d.setHours(h, m || 0, 0, 0); return d.getTime() }
function daysAgoAt(days, h, m) { const d = new Date(); d.setDate(d.getDate() - days); d.setHours(h, m || 0, 0, 0); return d.getTime() }

function seedData() {
  const startA = todayAt(19, 30)
  const startB = todayAt(21, 45)
  const users = {}
  const mkUser = (id, nickname, credit) => { users[id] = { id, nickname, credit: Object.assign(rules.emptyCredit(), credit || {}) } }
  mkUser('u1', '球友01', { historyPigeons: 5, redeemedPigeons: 1, revokedPigeons: 1, totalAttendance: 8, totalConfirmedSignups: 13, streakProgress: 0 })
  mkUser('u2', '球友02', { historyPigeons: 1, totalAttendance: 6, totalConfirmedSignups: 7, streakProgress: 2 })
  mkUser('u3', '球友03', { historyPigeons: 3, redeemedPigeons: 1, totalAttendance: 15, totalConfirmedSignups: 17, streakProgress: 4 })
  for (let i = 4; i <= 14; i += 1) mkUser('u' + i, '球友' + (i < 10 ? '0' + i : '' + i), { totalAttendance: i, totalConfirmedSignups: i + 1, streakProgress: i % 4 })
  const games = [
    { id: 'g1', organizerId: 'u1', location: clone(VENUE_A), startTime: startA, teamSize: 5, note: '自带深浅两色球衣，场地费 AA', status: 'recruiting', fenceRadiusMeters: rules.MERGE_RADIUS_METERS, createdAt: startA - 6 * 60 * 60 * 1000 },
    { id: 'g2', organizerId: 'u3', location: clone(VENUE_B), startTime: startB, teamSize: 8, note: '晚场慢节奏，欢迎新人', status: 'recruiting', fenceRadiusMeters: rules.MERGE_RADIUS_METERS, createdAt: startB - 5 * 60 * 60 * 1000 },
    { id: 'pg1', organizerId: 'u3', location: clone(VENUE_A), startTime: daysAgoAt(1, 19, 30), teamSize: 5, note: '昨日夜场', status: 'settled', settled: true, settledAt: daysAgoAt(1, 19, 30) + rules.SETTLE_DELAY_MS, fenceRadiusMeters: rules.MERGE_RADIUS_METERS, createdAt: daysAgoAt(1, 19, 30) - 6 * 60 * 60 * 1000 },
    { id: 'pg2', organizerId: 'u2', location: clone(VENUE_B), startTime: daysAgoAt(2, 20, 0), teamSize: 5, note: '笼式小场', status: 'settled', settled: true, settledAt: daysAgoAt(2, 20, 0) + rules.SETTLE_DELAY_MS, fenceRadiusMeters: rules.MERGE_RADIUS_METERS, createdAt: daysAgoAt(2, 20, 0) - 6 * 60 * 60 * 1000 },
    { id: 'pg3', organizerId: 'u3', location: clone(VENUE_A), startTime: daysAgoAt(3, 19, 0), teamSize: 5, note: '', status: 'settled', settled: true, settledAt: daysAgoAt(3, 19, 0) + rules.SETTLE_DELAY_MS, fenceRadiusMeters: rules.MERGE_RADIUS_METERS, createdAt: daysAgoAt(3, 19, 0) - 6 * 60 * 60 * 1000 },
    { id: 'pg4', organizerId: 'u2', location: clone(VENUE_B), startTime: daysAgoAt(4, 20, 30), teamSize: 8, note: '大场对抗', status: 'settled', settled: true, settledAt: daysAgoAt(4, 20, 30) + rules.SETTLE_DELAY_MS, fenceRadiusMeters: rules.MERGE_RADIUS_METERS, createdAt: daysAgoAt(4, 20, 30) - 6 * 60 * 60 * 1000 },
    { id: 'pg5', organizerId: 'u3', location: clone(VENUE_A), startTime: daysAgoAt(5, 19, 30), teamSize: 5, note: '', status: 'settled', settled: true, settledAt: daysAgoAt(5, 19, 30) + rules.SETTLE_DELAY_MS, fenceRadiusMeters: rules.MERGE_RADIUS_METERS, createdAt: daysAgoAt(5, 19, 30) - 6 * 60 * 60 * 1000 },
    { id: 'pg_org', organizerId: 'u1', location: clone(VENUE_A), startTime: daysAgoAt(1, 21, 45), teamSize: 5, note: 'u1 发起的已结算局，含一条待裁决申诉', status: 'settled', settled: true, settledAt: daysAgoAt(1, 21, 45) + rules.SETTLE_DELAY_MS, fenceRadiusMeters: rules.MERGE_RADIUS_METERS, createdAt: daysAgoAt(1, 21, 45) - 6 * 60 * 60 * 1000 },
  ]
  const signups = [], checkins = []
  for (let i = 1; i <= 12; i += 1) signups.push({ id: 's_u' + i, gameId: 'g1', userId: 'u' + i, type: 'confirmed', status: 'confirmed', signedAt: startA - 5 * 60 * 60 * 1000 + i * 60000, cancelledAt: null })
  signups.push({ id: 's_u13', gameId: 'g1', userId: 'u13', type: 'watching', status: 'watching', signedAt: startA - 4 * 60 * 60 * 1000, cancelledAt: null })
  signups.push({ id: 's_u14', gameId: 'g1', userId: 'u14', type: 'watching', status: 'watching', signedAt: startA - 4 * 60 * 60 * 1000, cancelledAt: null })
  for (let i = 1; i <= 7; i += 1) checkins.push({ id: 'c_u' + i, gameId: 'g1', userId: 'u' + i, checkinAt: startA - 20 * 60000 + i * 3 * 60000, method: 'location' })
  for (let i = 1; i <= 4; i += 1) signups.push({ id: 's2_u' + i, gameId: 'g2', userId: 'u' + i, type: 'confirmed', status: 'confirmed', signedAt: startB - 3 * 60 * 60 * 1000, cancelledAt: null })
  ;['pg1', 'pg2', 'pg3', 'pg4', 'pg5'].forEach((gid) => {
    const g = games.find((x) => x.id === gid)
    signups.push({ id: 's_' + gid + '_u1', gameId: gid, userId: 'u1', type: 'confirmed', status: 'confirmed', signedAt: g.startTime - 5 * 60 * 60 * 1000, cancelledAt: null, outcome: 'pigeon', settledAt: g.startTime + rules.SETTLE_DELAY_MS })
  })
  signups.push({ id: 's_pg_org_u2', gameId: 'pg_org', userId: 'u2', type: 'confirmed', status: 'confirmed', signedAt: daysAgoAt(1, 21, 45) - 5 * 60 * 60 * 1000, cancelledAt: null, outcome: 'pigeon', settledAt: daysAgoAt(1, 21, 45) + rules.SETTLE_DELAY_MS })
  const settleTs = (gid) => games.find((x) => x.id === gid).startTime + rules.SETTLE_DELAY_MS
  const pigeonRecords = [
    { id: 'pr1', gameId: 'pg1', userId: 'u1', createdAt: settleTs('pg1'), status: 'active', redeemedAt: null, revokedBy: null, revokedAt: null, revokeReason: null },
    { id: 'pr2', gameId: 'pg2', userId: 'u1', createdAt: settleTs('pg2'), status: 'active', redeemedAt: null, revokedBy: null, revokedAt: null, revokeReason: null },
    { id: 'pr3', gameId: 'pg3', userId: 'u1', createdAt: settleTs('pg3'), status: 'revoked', redeemedAt: null, revokedBy: 'u3', revokedAt: settleTs('pg3') + 2 * 60 * 60 * 1000, revokeReason: '队友作证确已到场，定位未打开' },
    { id: 'pr4', gameId: 'pg4', userId: 'u1', createdAt: settleTs('pg4'), status: 'active', redeemedAt: null, revokedBy: null, revokedAt: null, revokeReason: null },
    { id: 'pr5', gameId: 'pg5', userId: 'u1', createdAt: settleTs('pg5'), status: 'redeemed', redeemedAt: daysAgoAt(1, 9, 0), revokedBy: null, revokedAt: null, revokeReason: null },
    { id: 'pr_org', gameId: 'pg_org', userId: 'u2', createdAt: settleTs('pg_org'), status: 'active', redeemedAt: null, revokedBy: null, revokedAt: null, revokeReason: null },
  ]
  const appeals = [
    { id: 'ap1', pigeonRecordId: 'pr2', gameId: 'pg2', userId: 'u1', reason: '临时加班，结束后赶到球场时定位没打开', status: 'pending', decidedBy: null, decidedAt: null, decisionNote: null, createdAt: settleTs('pg2') + 30 * 60000 },
    { id: 'ap2', pigeonRecordId: 'pr3', gameId: 'pg3', userId: 'u1', reason: '人在现场，手机没电没签上到', status: 'approved', decidedBy: 'u3', decidedAt: settleTs('pg3') + 2 * 60 * 60 * 1000, decisionNote: '队友作证，撤销这一次', createdAt: settleTs('pg3') + 30 * 60000 },
    { id: 'ap3', pigeonRecordId: 'pr4', gameId: 'pg4', userId: 'u1', reason: '那天去的是另一个球场，记混了', status: 'rejected', decidedBy: 'u2', decidedAt: settleTs('pg4') + 3 * 60 * 60 * 1000, decisionNote: '本场名单与现场确认均无到场记录', createdAt: settleTs('pg4') + 30 * 60000 },
    { id: 'ap_org', pigeonRecordId: 'pr_org', gameId: 'pg_org', userId: 'u2', reason: '手机没电，到了现场但没签上到', status: 'pending', decidedBy: null, decidedAt: null, decisionNote: null, createdAt: settleTs('pg_org') + 30 * 60000 },
  ]
  const notifications = [
    { id: 'nt1', userId: 'u1', type: 'game_change', gameId: 'g1', pigeonRecordId: null, title: '球局信息变更', content: '发起人补充了备注：自带深浅两色球衣，场地费 AA。时间地点不变。', createdAt: Date.now() - 30 * 60000, read: false },
    { id: 'nt2', userId: 'u1', type: 'milestone', gameId: 'g1', pigeonRecordId: null, title: '已成局', content: '今晚 19:30 市体育中心足球场已达到成局门槛：确定报名 12 人（门槛 10 人）。', createdAt: Date.now() - 60 * 60000, read: false },
    { id: 'nt3', userId: 'u1', type: 'settlement_pigeon', gameId: 'pg1', pigeonRecordId: 'pr1', title: '结算结果：被记鸽 1 次', content: '你报名了昨日 19:30 的球局但未签到，已记鸽 1 次。如有特殊情况可向本场发起人申诉。', createdAt: settleTs('pg1') + 10 * 60000, read: true },
    { id: 'nt4', userId: 'u1', type: 'appeal_decision', gameId: 'pg4', pigeonRecordId: 'pr4', title: '申诉已驳回', content: '你对该场鸽记录的申诉已被发起人驳回：本场名单与现场确认均无到场记录。', createdAt: settleTs('pg4') + 3 * 60 * 60 * 1000, read: true },
    { id: 'nt5', userId: 'u1', type: 'redeem_success', gameId: 'pg5', pigeonRecordId: 'pr5', title: '已抵消 1 次鸽', content: '连续守约满 5 场，已抵消最早的 1 次鸽记录，鸽王等级已实时更新。', createdAt: daysAgoAt(1, 9, 0), read: true },
  ]
  return { seq: 100, users, games, signups, checkins, pigeonRecords, appeals, notifications }
}

function loadDb() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) { const d = JSON.parse(raw); if (d && d.users && d.games) return d }
  } catch (e) { /* 损坏则重建种子 */ }
  const d = seedData()
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(d)) } catch (e) {}
  return d
}
function saveDb(db) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(db)) } catch (e) {} }
let db = loadDb()
function nextId(prefix) { db.seq = (db.seq || 100) + 1; return prefix + '_' + db.seq + '_' + Date.now().toString(36) }
export function getCurrentUserId() { return localStorage.getItem(CURRENT_USER_KEY) || 'u1' }
export function setCurrentUserId(id) { localStorage.setItem(CURRENT_USER_KEY, id) }
export function listUsers() { return Object.values(db.users).map((u) => ({ id: u.id, nickname: u.nickname })) }
export function getSeedVenues() { return clone(SEED_VENUES) }
export function resetDemo() { localStorage.removeItem(STORAGE_KEY); db = seedData(); saveDb(db); return clone(db) }

// ---------- 内部组装 ----------
function enrichSignup(s) {
  const user = db.users[s.userId] || { id: s.userId, nickname: s.userId, credit: rules.emptyCredit() }
  const eff = rules.effectivePigeons(user.credit)
  return Object.assign({}, s, { nickname: user.nickname, effectivePigeons: eff, pigeon: rules.pigeonLevel(eff) })
}
function gameStats(game) {
  const list = db.signups.filter((s) => s.gameId === game.id)
  const checkinList = db.checkins.filter((c) => c.gameId === game.id)
  const confirmed = list.filter((s) => s.type === 'confirmed' && s.status !== 'cancelled' && !s.cancelledAt)
  const watching = list.filter((s) => s.type === 'watching' && s.status !== 'cancelled')
  const arrivedUserIds = new Set(checkinList.map((c) => c.userId))
  const arrived = checkinList.slice().sort((a, b) => a.checkinAt - b.checkinAt).map((c) => {
    const u = db.users[c.userId] || { nickname: c.userId, credit: rules.emptyCredit() }
    const eff = rules.effectivePigeons(u.credit)
    return Object.assign({}, c, { nickname: u.nickname, pigeon: rules.pigeonLevel(eff) })
  })
  return { confirmedCount: confirmed.length, watchingCount: watching.length, arrivedCount: arrivedUserIds.size, threshold: rules.formedThreshold(game.teamSize), formed: rules.isFormed(confirmed.length, game.teamSize), teams: rules.buildTeams(arrived, game.teamSize), arrived }
}
function enrichGame(game) {
  const stats = gameStats(game)
  const organizer = db.users[game.organizerId]
  return Object.assign({}, game, { organizerNickname: organizer ? organizer.nickname : game.organizerId, stats })
}
function gameBrief(gameId) {
  const g = db.games.find((x) => x.id === gameId); if (!g) return null
  const organizer = db.users[g.organizerId]
  return { id: g.id, organizerId: g.organizerId, organizerNickname: organizer ? organizer.nickname : g.organizerId, location: clone(g.location), startTime: g.startTime, teamSize: g.teamSize, status: g.status }
}
function latestAppealOf(pigeonRecordId) {
  const list = db.appeals.filter((a) => a.pigeonRecordId === pigeonRecordId).slice().sort((a, b) => b.createdAt - a.createdAt)
  return list[0] || null
}
function enrichPigeonRecord(r) {
  const user = db.users[r.userId] || { nickname: r.userId }
  const appeal = latestAppealOf(r.id)
  return Object.assign({}, r, { nickname: user.nickname, game: gameBrief(r.gameId), appeal: appeal ? clone(appeal) : null })
}
function enrichAppeal(a) {
  const user = db.users[a.userId] || { nickname: a.userId }
  const record = db.pigeonRecords.find((r) => r.id === a.pigeonRecordId) || null
  return Object.assign({}, a, { nickname: user.nickname, recordStatus: record ? record.status : null, game: gameBrief(a.gameId) })
}
function enrichNotification(n) { return Object.assign({}, n, { game: n.gameId ? gameBrief(n.gameId) : null }) }
function pushNotification(userId, type, gameId, pigeonRecordId, title, content) {
  db.notifications.push({ id: nextId('nt'), userId, type, gameId: gameId || null, pigeonRecordId: pigeonRecordId || null, title, content, createdAt: Date.now(), read: false })
}

// ---------- 懒结算：读时对已过结算时刻且未结算的局结算一次（幂等） ----------
export function settleDue() {
  const now = Date.now()
  let changed = false
  db.games.forEach((game) => {
    if (game.status === 'cancelled' || game.status === 'settled' || game.settled) return
    if (now < rules.settleAtOf(game)) return
    const signups = db.signups.filter((s) => s.gameId === game.id)
    const checkins = db.checkins.filter((c) => c.gameId === game.id)
    const creditsByUserId = {}
    Object.values(db.users).forEach((u) => { creditsByUserId[u.id] = clone(u.credit) })
    const res = rules.settleGame(game, signups, checkins, creditsByUserId, now)
    if (!res.settled) return
    res.results.forEach((r) => {
      const user = db.users[r.userId]; if (!user) return
      const beforeRedeemed = user.credit.redeemedPigeons
      user.credit = res.credits[r.userId] || user.credit
      const s = signups.find((x) => x.userId === r.userId)
      if (s) { s.outcome = r.outcome; s.settledAt = res.settleAt }
      if (r.outcome === 'pigeon') {
        const exists = db.pigeonRecords.find((x) => x.gameId === game.id && x.userId === r.userId)
        if (!exists) {
          const rec = { id: nextId('pr'), gameId: game.id, userId: r.userId, createdAt: res.settleAt, status: 'active', redeemedAt: null, revokedBy: null, revokedAt: null, revokeReason: null }
          db.pigeonRecords.push(rec)
          pushNotification(r.userId, 'settlement_pigeon', game.id, rec.id, '结算结果：被记鸽 1 次', '你报名了这场球局但未签到，已记鸽 1 次。如有特殊情况可向本场发起人申诉。')
        }
      }
      if (user.credit.redeemedPigeons > beforeRedeemed) {
        const redeemed = db.pigeonRecords.filter((x) => x.userId === r.userId && x.status === 'redeemed').sort((a, b) => (b.redeemedAt || 0) - (a.redeemedAt || 0))[0]
        if (redeemed && !redeemed.redeemedAt) redeemed.redeemedAt = res.settleAt
        pushNotification(r.userId, 'redeem_success', game.id, redeemed ? redeemed.id : null, '已抵消 1 次鸽', '连续守约满 5 场，已抵消最早的 1 次鸽记录，鸽王等级已实时更新。')
      }
    })
    game.status = 'settled'; game.settled = true; game.settledAt = res.settleAt
    changed = true
  })
  if (changed) saveDb(db)
  return changed
}

// ---------- 对外接口 ----------
export function listGames() { settleDue(); return clone(db.games.filter((g) => g.status !== 'cancelled').slice().sort((a, b) => a.startTime - b.startTime).map(enrichGame)) }
export function getGameDetail(gameId) {
  settleDue()
  const game = db.games.find((g) => g.id === gameId); if (!game) return null
  const enriched = enrichGame(game)
  enriched.signupList = db.signups.filter((s) => s.gameId === gameId).map(enrichSignup)
  return clone(enriched)
}
export function createGame(data) {
  settleDue()
  const candidate = { location: data.location, startTime: data.startTime, teamSize: data.teamSize || 5 }
  const target = rules.findMergeTarget(candidate, db.games)
  if (target) return { merged: true, target: clone(enrichGame(target)) }
  const game = { id: nextId('g'), organizerId: data.organizerId || getCurrentUserId(), location: clone(data.location), startTime: data.startTime, teamSize: data.teamSize || 5, note: data.note || '', status: 'recruiting', fenceRadiusMeters: rules.MERGE_RADIUS_METERS, createdAt: Date.now() }
  db.games.push(game)
  db.signups.push({ id: nextId('s'), gameId: game.id, userId: game.organizerId, type: 'confirmed', status: 'confirmed', signedAt: Date.now(), cancelledAt: null })
  saveDb(db)
  return { merged: false, game: clone(enrichGame(game)) }
}
export function signup(gameId, userId, type) {
  const uid = userId || getCurrentUserId()
  const game = db.games.find((g) => g.id === gameId); if (!game) return null
  const before = gameStats(game).confirmedCount
  const exist = db.signups.find((s) => s.gameId === gameId && s.userId === uid && s.status !== 'cancelled')
  if (exist) { exist.type = type || exist.type; exist.status = exist.type; saveDb(db); return clone(enrichSignup(exist)) }
  const rec = { id: nextId('s'), gameId, userId: uid, type: type || 'confirmed', status: type || 'confirmed', signedAt: Date.now(), cancelledAt: null }
  db.signups.push(rec)
  const after = gameStats(game)
  if ((type || 'confirmed') === 'confirmed' && before < after.threshold && after.confirmedCount >= after.threshold) {
    pushNotification(game.organizerId, 'milestone', gameId, null, '已成局', `${game.location.name}已达到成局门槛：确定报名 ${after.confirmedCount} 人（门槛 ${after.threshold} 人）。`)
  }
  saveDb(db)
  return clone(enrichSignup(rec))
}
export function cancelSignup(gameId, userId) {
  const uid = userId || getCurrentUserId()
  const rec = db.signups.find((s) => s.gameId === gameId && s.userId === uid && s.status !== 'cancelled')
  if (rec) { rec.status = 'cancelled'; rec.cancelledAt = Date.now(); saveDb(db) }
  return { ok: true }
}
export function checkin(gameId, userId, location, now) {
  const uid = userId || getCurrentUserId()
  const game = db.games.find((g) => g.id === gameId)
  if (!game) return { ok: false, reason: 'no_game' }
  const verdict = rules.canCheckin(game, location, now == null ? Date.now() : now)
  if (!verdict.ok) return { ok: false, reason: verdict.reason, distance: verdict.distance }
  const dup = db.checkins.find((c) => c.gameId === gameId && c.userId === uid)
  if (dup) return { ok: true, reason: 'already', checkin: clone(dup) }
  const rec = { id: nextId('c'), gameId, userId: uid, checkinAt: now == null ? Date.now() : now, method: 'location' }
  db.checkins.push(rec); saveDb(db)
  return { ok: true, reason: 'ok', checkin: clone(rec) }
}
export function proxyCheckin(gameId, targetUserId, reason) {
  const me = getCurrentUserId()
  const game = db.games.find((g) => g.id === gameId)
  if (!game) return { ok: false, error: 'game_not_found' }
  if (game.organizerId !== me) return { ok: false, error: 'forbidden' }
  if (!targetUserId) return { ok: false, error: 'target_required' }
  const existing = db.checkins.find((c) => c.gameId === gameId && c.userId === targetUserId)
  if (existing) return { ok: true, reason: 'already', checkin: clone(existing) }
  const rec = { id: nextId('c'), gameId, userId: targetUserId, checkinAt: Date.now(), method: 'proxy', proxyBy: me, proxyAt: Date.now(), proxyReason: reason || '' }
  db.checkins.push(rec); saveDb(db)
  return { ok: true, reason: 'ok', checkin: clone(rec) }
}
export function updateGame(gameId, patch) {
  const me = getCurrentUserId()
  const game = db.games.find((g) => g.id === gameId)
  if (!game) return { ok: false, error: 'game_not_found' }
  if (game.organizerId !== me) return { ok: false, error: 'forbidden' }
  if (game.status === 'cancelled' || game.status === 'settled') return { ok: false, error: 'game_closed' }
  const touchesKey = patch.startTime != null || patch.location != null
  if (touchesKey && Date.now() >= game.startTime - rules.CHECKIN_OPEN_BEFORE_MS) return { ok: false, error: 'locked', message: '签到已开启，时间与地点锁定' }
  ;['startTime', 'location', 'teamSize', 'note'].forEach((k) => { if (patch[k] !== undefined) game[k] = patch[k] })
  db.signups.filter((s) => s.gameId === gameId && s.type === 'confirmed' && s.status !== 'cancelled' && s.userId !== me).forEach((s) => pushNotification(s.userId, 'game_change', gameId, null, '球局信息变更', '发起人修改了本场的时间、地点、赛制或备注，请以球局详情为准。'))
  saveDb(db)
  return { ok: true, game: clone(enrichGame(game)) }
}
export function cancelGame(gameId) {
  const me = getCurrentUserId()
  const game = db.games.find((g) => g.id === gameId)
  if (!game) return { ok: false, error: 'game_not_found' }
  if (game.organizerId !== me) return { ok: false, error: 'forbidden' }
  game.status = 'cancelled'; game.cancelledAt = Date.now()
  db.signups.filter((s) => s.gameId === gameId && s.status !== 'cancelled').forEach((s) => pushNotification(s.userId, 'game_change', gameId, null, '球局已取消', '发起人取消了整场球局，本场所有报名免鸽。'))
  saveDb(db)
  return { ok: true }
}
export function endGame(gameId) {
  const me = getCurrentUserId()
  const game = db.games.find((g) => g.id === gameId)
  if (!game) return { ok: false, error: 'game_not_found' }
  if (game.organizerId !== me) return { ok: false, error: 'forbidden' }
  game.status = 'ended'; game.endedAt = Date.now(); saveDb(db)
  return { ok: true }
}
export function exitOrganizer(gameId) {
  const me = getCurrentUserId()
  const game = db.games.find((g) => g.id === gameId)
  if (!game) return { ok: false, error: 'game_not_found' }
  if (game.organizerId !== me) return { ok: false, error: 'forbidden' }
  const next = db.signups.filter((s) => s.gameId === gameId && s.userId !== me && s.type === 'confirmed' && s.status !== 'cancelled').slice().sort((a, b) => a.signedAt - b.signedAt)[0]
  cancelSignup(gameId, me)
  if (!next) { game.status = 'cancelled'; game.cancelledAt = Date.now(); saveDb(db); return { ok: true, transferredTo: null, cancelled: true } }
  game.organizerId = next.userId
  pushNotification(next.userId, 'game_change', gameId, null, '你已成为本场发起人', '原发起人退出，由最早确定报名的你接任本场发起人。')
  saveDb(db)
  return { ok: true, transferredTo: next.userId, cancelled: false }
}
export function getUserProfile(userId) {
  const uid = userId || getCurrentUserId()
  const user = db.users[uid]; if (!user) return null
  const credit = user.credit
  const eff = rules.effectivePigeons(credit)
  const total = credit.totalConfirmedSignups
  const attended = Math.max(0, total - (credit.historyPigeons - credit.revokedPigeons))
  const isNewcomer = total < 5
  return clone({ id: user.id, nickname: user.nickname, totalAttendance: credit.totalAttendance, totalConfirmedSignups: total, attendanceRate: isNewcomer ? null : Math.round((attended / total) * 100), isNewcomer, historyPigeons: credit.historyPigeons, redeemedPigeons: credit.redeemedPigeons, revokedPigeons: credit.revokedPigeons, effectivePigeons: eff, pigeon: rules.pigeonLevel(eff), streakProgress: credit.streakProgress, redeemRequired: rules.REDEEM_REQUIRED })
}
export function listPigeonRecords(userId) {
  const uid = userId || getCurrentUserId()
  return clone(db.pigeonRecords.filter((r) => r.userId === uid).slice().sort((a, b) => b.createdAt - a.createdAt).map(enrichPigeonRecord))
}
export function getAppealContext(pigeonRecordId) {
  const record = db.pigeonRecords.find((r) => r.id === pigeonRecordId); if (!record) return null
  const enriched = enrichPigeonRecord(record)
  return clone({ record: enriched, game: enriched.game, appeal: enriched.appeal })
}
export function submitAppeal(pigeonRecordId, reason) {
  const me = getCurrentUserId()
  const record = db.pigeonRecords.find((r) => r.id === pigeonRecordId && r.userId === me)
  if (!record) return { ok: false, error: 'record_not_found' }
  if (record.status !== 'active') return { ok: false, error: 'record_not_active' }
  const pending = db.appeals.find((a) => a.pigeonRecordId === record.id && a.status === 'pending')
  if (pending) return { ok: false, error: 'appeal_pending' }
  const appeal = { id: nextId('ap'), pigeonRecordId: record.id, gameId: record.gameId, userId: me, reason: reason || '', status: 'pending', decidedBy: null, decidedAt: null, decisionNote: null, createdAt: Date.now() }
  db.appeals.push(appeal); saveDb(db)
  return { ok: true, appeal: clone(enrichAppeal(appeal)) }
}
export function listAppeals(gameId) {
  let list
  const game = gameId ? db.games.find((g) => g.id === gameId) : null
  if (game && game.organizerId === getCurrentUserId()) list = db.appeals.filter((a) => a.gameId === gameId)
  else list = db.appeals.filter((a) => a.userId === getCurrentUserId())
  return clone(list.slice().sort((a, b) => b.createdAt - a.createdAt).map(enrichAppeal))
}
export function resolveAppeal(appealId, approve, note) {
  const me = getCurrentUserId()
  const appeal = db.appeals.find((a) => a.id === appealId)
  if (!appeal) return { ok: false, error: 'appeal_not_found' }
  const game = db.games.find((g) => g.id === appeal.gameId)
  if (!game) return { ok: false, error: 'game_not_found' }
  if (game.organizerId !== me) return { ok: false, error: 'forbidden' }
  if (appeal.status !== 'pending') return { ok: false, error: 'appeal_decided' }
  if (approve) { const revoked = revokePigeon(appeal.pigeonRecordId, note || appeal.reason); if (!revoked.ok) return revoked }
  appeal.status = approve ? 'approved' : 'rejected'; appeal.decidedBy = me; appeal.decidedAt = Date.now(); appeal.decisionNote = note || ''
  const target = db.users[appeal.userId]
  if (target) pushNotification(appeal.userId, 'appeal_decision', appeal.gameId, appeal.pigeonRecordId, approve ? '申诉已通过' : '申诉已驳回', approve ? '发起人撤销了这条鸽记录。' : ('申诉已被发起人驳回：' + (note || '')))
  saveDb(db)
  return { ok: true }
}
export function revokePigeon(pigeonRecordId, reason) {
  const me = getCurrentUserId()
  const record = db.pigeonRecords.find((r) => r.id === pigeonRecordId)
  if (!record) return { ok: false, error: 'record_not_found' }
  const game = db.games.find((g) => g.id === record.gameId)
  if (!game) return { ok: false, error: 'game_not_found' }
  if (game.organizerId !== me) return { ok: false, error: 'forbidden' }
  if (record.status !== 'active') return { ok: false, error: 'record_not_active' }
  record.status = 'revoked'; record.revokedBy = me; record.revokedAt = Date.now(); record.revokeReason = reason || ''
  const user = db.users[record.userId]; if (user) user.credit.revokedPigeons += 1
  saveDb(db)
  return { ok: true, recordId: record.id, effectivePigeons: user ? rules.effectivePigeons(user.credit) : 0 }
}
export function listMyGames(userId) {
  settleDue()
  const uid = userId || getCurrentUserId()
  const now = Date.now()
  const out = []
  db.games.forEach((game) => {
    const isOrganizer = game.organizerId === uid
    const mySignup = db.signups.find((s) => s.gameId === game.id && s.userId === uid && s.status !== 'cancelled') || null
    if (!isOrganizer && !mySignup) return
    let group
    if (game.status === 'settled' || game.status === 'cancelled' || now >= rules.settleAtOf(game)) group = 'ended'
    else if (game.status === 'ended' || now >= game.startTime + rules.ASSUMED_SESSION_MS) group = 'pendingSettlement'
    else group = 'active'
    const enriched = enrichGame(game)
    enriched.relation = isOrganizer && mySignup ? 'both' : isOrganizer ? 'organizer' : 'signup'
    enriched.mySignup = mySignup ? { type: mySignup.type, status: mySignup.status, outcome: mySignup.outcome || null } : null
    enriched.group = group; enriched.settleAt = rules.settleAtOf(game)
    enriched.pendingAppealCount = isOrganizer ? db.appeals.filter((a) => a.gameId === game.id && a.status === 'pending').length : 0
    out.push(enriched)
  })
  const groupOrder = { active: 0, pendingSettlement: 1, ended: 2 }
  out.sort((a, b) => groupOrder[a.group] - groupOrder[b.group] || (a.group === 'ended' ? b.startTime - a.startTime : a.startTime - b.startTime))
  return clone(out)
}
export function listNotifications() {
  const uid = getCurrentUserId()
  return clone(db.notifications.filter((n) => !n.userId || n.userId === uid).slice().sort((a, b) => b.createdAt - a.createdAt).map(enrichNotification))
}
export function markNotificationRead(id) {
  const n = db.notifications.find((x) => x.id === id); if (n) { n.read = true; saveDb(db) }
  return { ok: true }
}
export { rules }
