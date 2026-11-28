// 其余 5 个页面：签到结果 / 我的球局 / 个人主页 / 申诉 / 通知。
// 组件用 antd-mobile（Button / CapsuleTabs / Tag / TextArea），主色对齐小程序 #1a7f4b。
import { useEffect, useState } from 'react'
import { Button, CapsuleTabs, Tag, TextArea } from 'antd-mobile'
import * as store from './lib/store.js'
import { fmtTime, CHECKIN_REASONS } from './lib/format.js'
import { nav } from './App.jsx'

const TAG_COLOR = { 'tag-grey': 'default', 'tag-green': 'success', 'tag-orange': 'warning', 'tag-red': 'danger' }

export function CheckinResult({ query }) {
  const gameId = query.get('gameId') || ''
  const ok = query.get('ok') === '1'
  const reason = query.get('reason') || ''
  const distance = query.get('distance')
  const [game, setGame] = useState(null)
  useEffect(() => { if (gameId) setGame(store.getGameDetail(gameId)) }, [gameId])
  const teams = game?.stats?.teams
  const myTeam = teams?.teams?.find((t) => t.members.some((m) => m.userId === store.getCurrentUserId()))
  return (
    <div className="page">
      <h2>签到结果</h2>
      <div className={'card big ' + (ok ? 'ok' : 'bad')}>
        <div className="big-num">{ok ? '✓ 已到场' : '✕ 未签到'}</div>
        <p>{ok ? (CHECKIN_REASONS[reason] || '签到成功') : (CHECKIN_REASONS[reason] || '签到失败')}</p>
        {reason === 'too_far' && distance != null && <p>你距球场约 {distance} 米，围栏半径 500 米。走到球场范围内再打开页面签到，只在签到那一刻取一次位置。</p>}
        {reason === 'too_early' && game && <p>签到在开球前 1 小时开启，即 {fmtTime(game.startTime - 60 * 60 * 1000)}。</p>}
        {reason === 'no_location' && <p>浏览器没给到定位权限。请在浏览器地址栏允许定位后重试，或用球场演示位置。</p>}
        {ok && myTeam && <p>你分在第 {myTeam.index} 队（{myTeam.status === 'playing' ? '正在踢' : myTeam.status === 'waiting' ? '等候接波' : '组队中，还差 ' + myTeam.needed + ' 人满队'}）。</p>}
        {ok && teams && <p>本场已到场 {teams.total} 人 · 已凑满 {teams.fullTeamCount} 队 · 下一队还差 {teams.neededForNextTeam} 人。</p>}
      </div>
      <div className="btn-row">
        {game && <Button color="primary" onClick={() => nav('/game/' + gameId)}>回球局详情</Button>}
        <Button onClick={() => nav('/')}>回首页</Button>
      </div>
    </div>
  )
}

const GROUP_LABEL = { active: '进行中', pendingSettlement: '待结算', ended: '已结束' }
export function MyGames() {
  const [games, setGames] = useState(() => store.listMyGames())
  const [filter, setFilter] = useState('all')
  const refresh = () => setGames(store.listMyGames())
  useEffect(refresh, [])
  const shown = games.filter((g) => filter === 'all' || g.group === filter)
  return (
    <div className="page">
      <h2>我的球局</h2>
      <CapsuleTabs activeKey={filter} onChange={(k) => setFilter(k)}>
        <CapsuleTabs.Tab title="全部" key="all" />
        <CapsuleTabs.Tab title="进行中" key="active" />
        <CapsuleTabs.Tab title="待结算" key="pendingSettlement" />
        <CapsuleTabs.Tab title="已结束" key="ended" />
      </CapsuleTabs>
      {shown.length === 0 && <div className="card empty">这里还没有球局。去首页发起一场，或者报一场今晚的局。</div>}
      {shown.map((g) => (
        <div key={g.id} className="card game-card" onClick={() => nav('/game/' + g.id)}>
          <div className="row"><b>{g.location.name}</b><Tag color="default">{GROUP_LABEL[g.group]}</Tag></div>
          <div className="muted">{fmtTime(g.startTime)} · {g.teamSize}人制 · {g.relation === 'organizer' ? '我发起的' : g.relation === 'both' ? '我发起并报名' : '我报名的'}</div>
          <div className="muted">确定 {g.stats.confirmedCount} 人 · 已到场 {g.stats.arrivedCount} 人{g.pendingAppealCount ? ` · 待裁决申诉 ${g.pendingAppealCount} 条` : ''}</div>
          {g.mySignup && <div className="muted">我的状态：{g.mySignup.status === 'cancelled' ? '已取消' : g.mySignup.type === 'watching' ? '观望' : g.mySignup.outcome === 'pigeon' ? '已结算 · 鸽' : g.mySignup.outcome === 'attended' ? '已结算 · 守约' : '确定报名'}</div>}
        </div>
      ))}
      <p className="muted small">分组口径：未开球/正在踢为进行中；踢完未到开球+4 小时为待结算；已结算/已取消/已过结算时刻为已结束。</p>
    </div>
  )
}

const RECORD_STATUS = { active: { text: '有效', cls: 'tag-red' }, revoked: { text: '已撤销', cls: 'tag-green' }, redeemed: { text: '已抵消', cls: 'tag-green' } }
const APPEAL_STATUS = { pending: '申诉待裁决', approved: '申诉已通过', rejected: '申诉已驳回' }
export function Profile() {
  const [profile, setProfile] = useState(null)
  const [records, setRecords] = useState([])
  useEffect(() => { setProfile(store.getUserProfile()); setRecords(store.listPigeonRecords()) }, [])
  if (!profile) return <div className="page">加载中…</div>
  return (
    <div className="page">
      <h2>个人主页 · {profile.nickname}</h2>
      <div className="card">
        <div className="row"><span className="big-num">{profile.effectivePigeons} 次有效鸽</span>{profile.pigeon.label && <Tag color="danger">{profile.pigeon.label}</Tag>}</div>
        <p className="muted">出席 {profile.totalAttendance} 场 · 确定报名 {profile.totalConfirmedSignups} 场 · 守约率 {profile.isNewcomer ? '新人（不足 5 场，不显示百分比）' : profile.attendanceRate + '%'}</p>
        <div className="stat-row">
          <div><b>{profile.historyPigeons}</b><span>历史鸽</span></div>
          <div><b>{profile.redeemedPigeons}</b><span>已抵消</span></div>
          <div><b>{profile.revokedPigeons}</b><span>已撤销</span></div>
          <div><b>{profile.streakProgress}/{profile.redeemRequired}</b><span>赎鸽进度</span></div>
        </div>
        <p className="muted small">赎鸽：连续守约（确定报名 + 签到）满 5 场抵消最早 1 次鸽，进度清零重攒；中途再鸽进度清零；空降到场只计出席，不计进度。</p>
      </div>
      <h3>我的鸽记录</h3>
      {records.length === 0 && <div className="card empty">还没有鸽记录。保持守约，这张表就一直是空的。</div>}
      {records.map((r) => {
        const rs = RECORD_STATUS[r.status] || { text: r.status, cls: 'tag-grey' }
        return (
          <div key={r.id} className="card">
            <div className="row"><b>{r.game ? r.game.location.name : r.gameId}</b><Tag color={TAG_COLOR[rs.cls]}>{rs.text}</Tag></div>
            <div className="muted">{r.game ? fmtTime(r.game.startTime) : ''} · 记鸽时间 {fmtTime(r.createdAt)}</div>
            <div className="muted">{r.appeal ? APPEAL_STATUS[r.appeal.status] : r.status === 'active' ? '尚未申诉' : ''}{r.status === 'revoked' && r.revokeReason ? ' · 撤销原因：' + r.revokeReason : ''}</div>
            <Button size="small" onClick={() => nav('/appeal/' + r.id)}>{r.status !== 'active' ? '查看' : r.appeal && r.appeal.status === 'pending' ? '查看申诉' : '去申诉'}</Button>
          </div>
        )
      })}
      <Button onClick={() => nav('/notice')}>消息通知</Button>
    </div>
  )
}

export function Appeal({ recordId }) {
  const [ctx, setCtx] = useState(null)
  const [reason, setReason] = useState('')
  const [msg, setMsg] = useState('')
  useEffect(() => { setCtx(store.getAppealContext(recordId)) }, [recordId])
  if (!ctx) return <div className="page">找不到这条鸽记录。</div>
  const { record, game, appeal } = ctx
  const submit = () => {
    if (!reason.trim()) { setMsg('先写一句申诉理由。'); return }
    const r = store.submitAppeal(record.id, reason.trim())
    if (r.ok) { setMsg('已提交给本场发起人裁决。'); setCtx(store.getAppealContext(record.id)) }
    else setMsg('提交失败：' + (r.error === 'appeal_pending' ? '已有待裁决申诉' : r.error === 'record_not_active' ? '这条记录已不是有效状态' : r.error))
  }
  return (
    <div className="page">
      <h2>申诉</h2>
      <div className="card">
        <div className="row"><b>{game ? game.location.name : ''}</b><Tag color={TAG_COLOR[RECORD_STATUS[record.status]?.cls || 'tag-grey']}>{RECORD_STATUS[record.status]?.text || record.status}</Tag></div>
        <div className="muted">{game ? fmtTime(game.startTime) + ' · ' + game.teamSize + '人制 · 发起人 ' + game.organizerNickname : ''}</div>
        <div className="muted">记鸽时间 {fmtTime(record.createdAt)} · 规则：确定报名 + 结算前未取消 + 从未签到</div>
        {record.status === 'revoked' && <p>已撤销：{record.revokeReason || ''}</p>}
      </div>
      {appeal ? (
        <div className="card">
          <h3>申诉状态：{APPEAL_STATUS[appeal.status] || appeal.status}</h3>
          <p>理由：{appeal.reason}</p>
          {appeal.decisionNote && <p>裁决说明：{appeal.decisionNote}</p>}
          {appeal.status === 'rejected' && <><TextArea value={reason} onChange={(v) => setReason(v)} placeholder="改一下理由，重新提交…" rows={3} /><div className="btn-row"><Button color="primary" onClick={submit}>重新提交申诉</Button></div></>}
        </div>
      ) : record.status === 'active' ? (
        <div className="card">
          <h3>向本场发起人申诉</h3>
          <p className="muted">比如：手机没电、定位没打开、到了现场但没打开页面。发起人只能撤销，不能手动记鸽。</p>
          <TextArea value={reason} onChange={(v) => setReason(v)} placeholder="写清楚当时是什么情况…" rows={3} />
          <div className="btn-row"><Button color="primary" onClick={submit}>提交申诉</Button></div>
        </div>
      ) : null}
      {msg && <p>{msg}</p>}
      {game && <Button onClick={() => nav('/game/' + game.id)}>回球局详情</Button>}
    </div>
  )
}

const TYPE_META = {
  game_change: { title: '球局信息有变更', cls: 'tag-orange' },
  settlement_pigeon: { title: '结算结果：被记鸽', cls: 'tag-red' },
  redeem_success: { title: '信誉抵消成功', cls: 'tag-green' },
  milestone: { title: '成局里程碑', cls: 'tag-green' },
  appeal_decision: { title: '申诉裁决结果', cls: 'tag-orange' },
}
export function Notice() {
  const [list, setList] = useState(() => store.listNotifications())
  const [active, setActive] = useState(null)
  useEffect(() => { const l = store.listNotifications(); setList(l); if (l[0]) setActive(l[0]) }, [])
  const open = (n) => { setActive(n); store.markNotificationRead(n.id); setList(store.listNotifications()) }
  const unread = list.filter((n) => !n.read).length
  return (
    <div className="page">
      <h2>消息通知 {unread ? `（${unread} 条未读）` : ''}</h2>
      <p className="muted small">只推关键节点：发起人变更/取消、开球前 1 小时签到开启提醒、私密结算结果、发起人里程碑。不逐条推报名。</p>
      {active && (
        <div className="card">
          <div className="row"><b>{active.title}</b><Tag color={TAG_COLOR[TYPE_META[active.type]?.cls || 'tag-grey']}>{TYPE_META[active.type]?.title || active.type}</Tag></div>
          <p>{active.content}</p>
          <div className="muted">{fmtTime(active.createdAt)}</div>
          <div className="btn-row">
            {active.gameId && <Button size="small" onClick={() => nav('/game/' + active.gameId)}>看球局详情</Button>}
            {active.type === 'settlement_pigeon' && active.pigeonRecordId && <Button size="small" color="primary" onClick={() => nav('/appeal/' + active.pigeonRecordId)}>去申诉</Button>}
          </div>
        </div>
      )}
      {list.map((n) => (
        <div key={n.id} className={'card notice-item' + (n.read ? '' : ' unread')} onClick={() => open(n)}>
          <div className="row"><b>{n.title}</b><span className="muted small">{fmtTime(n.createdAt)}</span></div>
          <div className="muted">{n.content}</div>
        </div>
      ))}
      {list.length === 0 && <div className="card empty">还没有通知。</div>}
    </div>
  )
}
