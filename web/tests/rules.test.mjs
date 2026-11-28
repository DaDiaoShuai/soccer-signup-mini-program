// PRD 8 条验收用例的 Web 版复核（规则引擎与小程序版同口径）。
import test from 'node:test'
import assert from 'node:assert/strict'
import * as r from '../src/lib/rules.js'
const venue = { name: '市体育中心足球场', poiId: 'venue_a', latitude: 31.2304, longitude: 121.4737 }
const orig = { id: 'g1', location: venue, startTime: new Date('2026-11-28T18:00:00').getTime(), teamSize: 5 }
test('1 同场 19:30 对 18:00 原局发起 -> 合并', () => {
  assert.equal(r.findMergeTarget({ location: venue, startTime: new Date('2026-11-28T19:30:00').getTime() }, [orig])?.id, 'g1')
})
test('2 同场 21:00 对 18:00 原局发起 -> 差 3h 不合并', () => {
  assert.equal(r.findMergeTarget({ location: venue, startTime: new Date('2026-11-28T21:00:00').getTime() }, [orig]), null)
})
test('3 5 人制第 20 人报名无上限，4 队接波', () => {
  const arrived = Array.from({ length: 20 }, (_, i) => ({ userId: 'u' + i, checkinAt: 1000 + i }))
  const t = r.buildTeams(arrived, 5)
  assert.equal(t.fullTeamCount, 4); assert.equal(t.teams.length, 4)
})
test('4 围栏外点击签到 -> 拒绝', () => {
  const game = { ...orig, status: 'recruiting', fenceRadiusMeters: 500 }
  const v = r.canCheckin(game, { latitude: 31.3, longitude: 121.6 }, new Date('2026-11-28T18:30:00').getTime())
  assert.equal(v.ok, false); assert.equal(v.reason, 'too_far')
})
test('5 报名后开球后 3 小时取消 -> 免鸽', () => {
  const game = { ...orig, status: 'recruiting' }
  const s = [{ userId: 'u1', type: 'confirmed', status: 'cancelled', cancelledAt: new Date('2026-11-28T21:00:00').getTime() }]
  const res = r.settleGame(game, s, [], { u1: r.emptyCredit() }, new Date('2026-11-28T22:00:00').getTime())
  assert.equal(res.results[0].outcome, 'exempt')
})
test('6 报名未取消未签到，开球后 4 小时 -> 记鸽', () => {
  const game = { ...orig, status: 'recruiting' }
  const s = [{ userId: 'u1', type: 'confirmed', status: 'confirmed' }]
  const res = r.settleGame(game, s, [], { u1: r.emptyCredit() }, new Date('2026-11-28T22:00:00').getTime())
  assert.equal(res.results[0].outcome, 'pigeon')
})
test('7 连续守约满 5 场且有有效鸽 -> 抵消最早 1 次', () => {
  let c = { ...r.emptyCredit(), historyPigeons: 1 }
  for (let i = 0; i < 5; i++) c = r.applyAttendance(c, 'attended')
  assert.equal(r.effectivePigeons(c), 0); assert.equal(c.redeemedPigeons, 1); assert.equal(c.streakProgress, 0)
})
test('8 鸽等级映射', () => {
  assert.equal(r.pigeonLevel(1).label, '一级鸽王'); assert.equal(r.pigeonLevel(3).label, '二级鸽王')
  assert.equal(r.pigeonLevel(6).label, '三级鸽王'); assert.equal(r.pigeonLevel(7).label, '鸽帝')
})
