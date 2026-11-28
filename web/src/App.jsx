// 踢球报名 Web 应用：首页 / 发起 / 球局详情（含到场地图、接波队列、发起人管理、分享卡）。
// 视觉按小程序 app.wxss / app.json：绿顶栏、底部 TabBar、白卡 8px、灰底输入；组件用 antd-mobile（主色 #1a7f4b）。
import { useEffect, useMemo, useState } from 'react'
import { Button, CapsuleTabs, Dialog, Input, ProgressBar, Selector, TabBar, Tag, TextArea } from 'antd-mobile'
import { AddCircleOutline, AppOutline, BellOutline, UnorderedListOutline, UserOutline } from 'antd-mobile-icons'
import * as store from './lib/store.js'
import * as rules from './lib/rules.js'
import { fmtTime, fmtClock, fmtDateInput, phaseOf, PHASE_META, shareText } from './lib/format.js'
import MapView from './components/MapView.jsx'
import { CheckinResult, MyGames, Profile, Appeal, Notice } from './pages.jsx'

export function nav(path) { window.location.hash = '#' + path }
function useHash() {
  const [hash, setHash] = useState(() => window.location.hash.slice(1) || '/')
  useEffect(() => { const f = () => setHash(window.location.hash.slice(1) || '/'); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f) }, [])
  return hash
}
function parseRoute(hash) {
  const [path, qs] = hash.split('?')
  const parts = path.split('/').filter(Boolean)
  return { parts, query: new URLSearchParams(qs || '') }
}
const TAG_COLOR = { 'tag-grey': 'default', 'tag-green': 'success', 'tag-orange': 'warning' }

function UserSwitcher() {
  const [me, setMe] = useState(store.getCurrentUserId())
  const users = useMemo(() => store.listUsers(), [])
  return (
    <label className="user-switch">当前身份
      <select value={me} onChange={(e) => { store.setCurrentUserId(e.target.value); setMe(e.target.value); window.location.reload() }}>
        {users.map((u) => <option key={u.id} value={u.id}>{u.nickname}（{u.id}）</option>)}
      </select>
    </label>
  )
}

function Home() {
  const [games, setGames] = useState(() => store.listGames())
  const [view, setView] = useState('list')
  const [selected, setSelected] = useState(null)
  const now = Date.now()
  const visible = games.filter((g) => g.status !== 'settled' && g.status !== 'cancelled' && now < g.startTime + rules.SETTLE_DELAY_MS)
  const refresh = () => setGames(store.listGames())
  useEffect(refresh, [])
  const markers = visible.map((g) => ({ lat: g.location.latitude, lng: g.location.longitude, color: PHASE_META[phaseOf(g, now)].color, label: fmtClock(g.startTime) + ' · 已到 ' + g.stats.arrivedCount + ' 人', gameId: g.id }))
  const center = visible[0] ? { lat: visible[0].location.latitude, lng: visible[0].location.longitude } : { lat: 31.2304, lng: 121.4737 }
  return (
    <div className="page">
      <div className="hero">
        <h2>今天这场，到底能不能踢成？</h2>
        <p className="muted">已报名、已到场分开计数。只要点了取消就不算鸽；报名了不吭声直接消失，才算鸽。</p>
        <Button color="primary" size="large" block style={{ paddingInlineStart: 10 }} onClick={() => nav('/create')}><svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true" style={{ width: '1em', height: '1em', verticalAlign: '-0.125em', marginRight: 4 }}><path d="M12 5v14M5 12h14" vectorEffect="non-scaling-stroke" /></svg> 发起球局</Button>
      </div>
      <CapsuleTabs activeKey={view} onChange={(k) => setView(k)}>
        <CapsuleTabs.Tab title="列表" key="list" />
        <CapsuleTabs.Tab title="发现地图" key="map" />
      </CapsuleTabs>
      {view === 'map' && (
        <>
          <MapView center={center} markers={markers} height={360} bleed onMarkerClick={(m) => setSelected(visible.find((g) => g.id === m.gameId))} />
          <p className="muted small">灰 = 还差人成局 · 绿 = 已成局 · 橙 = 正在踢、可接波加入。点地图上的点看球局简卡。</p>
          {selected && (
            <div className="card game-card" onClick={() => nav('/game/' + selected.id)}>
              <div className="row"><b>{selected.location.name}</b><Tag color={TAG_COLOR[PHASE_META[phaseOf(selected, now)].cls]}>{PHASE_META[phaseOf(selected, now)].text}</Tag></div>
              <div className="muted">{fmtTime(selected.startTime)} · {selected.teamSize}人制 · 确定 {selected.stats.confirmedCount} 人（门槛 {selected.stats.threshold}）· 已到场 {selected.stats.arrivedCount} 人</div>
            </div>
          )}
        </>
      )}
      {view === 'list' && visible.map((g) => {
        const phase = phaseOf(g, now)
        const pct = Math.min(100, Math.round((g.stats.confirmedCount / Math.max(1, g.stats.threshold)) * 100))
        return (
          <div key={g.id} className="card game-card" onClick={() => nav('/game/' + g.id)}>
            <div className="row"><b>{g.location.name}</b><Tag color={TAG_COLOR[PHASE_META[phase].cls]}>{PHASE_META[phase].text}</Tag></div>
            <div className="muted">{fmtTime(g.startTime)} · {g.teamSize}人制 · 发起人 {g.organizerNickname}</div>
            <div className="progress-wrap"><ProgressBar percent={pct} /></div>
            <div className="game-status">{g.stats.formed ? '已成局' : '还差 ' + Math.max(0, g.stats.threshold - g.stats.confirmedCount) + ' 人成局'} <span className="muted">· 确定 {g.stats.confirmedCount}/{g.stats.threshold} 人 · 观望 {g.stats.watchingCount} 人 · 已到场 {g.stats.arrivedCount} 人</span></div>
            {g.note && <div className="muted">{g.note}</div>}
          </div>
        )
      })}
      {visible.length === 0 && <div className="card empty">今天还没有可报的球局。发起一场，群里就有人跟。</div>}
    </div>
  )
}

function Create() {
  const venues = store.getSeedVenues()
  const [venueIdx, setVenueIdx] = useState(0)
  const [venueName, setVenueName] = useState(venues[0].name)
  const [lat, setLat] = useState(String(venues[0].latitude))
  const [lng, setLng] = useState(String(venues[0].longitude))
  const [date, setDate] = useState(fmtDateInput(Date.now()))
  const [time, setTime] = useState('19:30')
  const [teamSize, setTeamSize] = useState(5)
  const [customSize, setCustomSize] = useState('')
  const [note, setNote] = useState('')
  const [mergeTip, setMergeTip] = useState(null)
  const [msg, setMsg] = useState('')
  const pickVenue = (i) => { setVenueIdx(i); setVenueName(venues[i].name); setLat(String(venues[i].latitude)); setLng(String(venues[i].longitude)) }
  const submit = () => {
    const startTime = new Date(date + 'T' + time + ':00').getTime()
    if (Number.isNaN(startTime)) { setMsg('时间填得不对，再看一眼。'); return }
    const size = teamSize === 0 ? parseInt(customSize, 10) : teamSize
    if (!size || size <= 0) { setMsg('每队人数填一个正整数。'); return }
    const res = store.createGame({ location: { name: venueName.trim() || '未命名球场', latitude: Number(lat), longitude: Number(lng) }, startTime, teamSize: size, note: note.trim() })
    if (res.merged) {
      const t = res.target
      setMergeTip({ gameId: t.id, text: `这个球场已有同一场局：${t.location.name}，${fmtTime(t.startTime)} 开球，${t.teamSize} 人制，已报名 ${t.stats.confirmedCount} 人。与你发起的时间相差 2 小时内，将合并为同一场，你将作为普通报名人加入。` })
      return
    }
    nav('/game/' + res.game.id)
  }
  return (
    <div className="page">
      <h2>发起球局</h2>
      <p className="muted small">四步：地点 → 时间 → 赛制 → 确认。提交时先查重：同一球场且与原局开球时间相差 ≤2 小时就合并，不会静默另开一场。</p>
      <div className="card form">
        <label>球场<select value={venueIdx} onChange={(e) => pickVenue(Number(e.target.value))}>{venues.map((v, i) => <option key={v.poiId} value={i}>{v.name}</option>)}</select></label>
        <label>球场名称<Input value={venueName} onChange={(v) => setVenueName(v)} clearable /></label>
        <div className="row2">
          <label>纬度<input value={lat} onChange={(e) => setLat(e.target.value)} inputMode="decimal" /></label>
          <label>经度<input value={lng} onChange={(e) => setLng(e.target.value)} inputMode="decimal" /></label>
        </div>
        <div className="row2">
          <label>日期<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <label>开球时间<input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
        </div>
        <label>赛制（每队人数）<Selector options={[{ label: '5 人制', value: 5 }, { label: '8 人制', value: 8 }, { label: '11 人制', value: 11 }, { label: '自定义', value: 0 }]} value={[teamSize]} onChange={(v) => setTeamSize(v[0])} /></label>
        {teamSize === 0 && <label>自定义每队人数<input value={customSize} onChange={(e) => setCustomSize(e.target.value)} inputMode="numeric" placeholder="例如 6" /></label>}
        <label>备注<TextArea value={note} onChange={(v) => setNote(v)} rows={2} placeholder="球衣颜色、费用、集合点…" /></label>
        {msg && <p>{msg}</p>}
        <Button color="primary" size="large" block onClick={submit}>确认发起</Button>
      </div>
      {mergeTip && (
        <div className="card warn">
          <p>{mergeTip.text}</p>
          <div className="btn-row">
            <Button color="primary" onClick={() => { store.signup(mergeTip.gameId, store.getCurrentUserId(), 'confirmed'); nav('/game/' + mergeTip.gameId) }}>加入这场</Button>
            <Button onClick={() => setMergeTip(null)}>放弃发起</Button>
          </div>
        </div>
      )}
    </div>
  )
}

const TEAM_STATUS = { playing: '正在踢', waiting: '等候接波', forming: '组队中' }
function GameDetail({ gameId }) {
  const [game, setGame] = useState(() => store.getGameDetail(gameId))
  const [msg, setMsg] = useState('')
  const [share, setShare] = useState(null)
  const [edit, setEdit] = useState(false)
  const [editNote, setEditNote] = useState('')
  const [editTeamSize, setEditTeamSize] = useState(5)
  const [proxyTarget, setProxyTarget] = useState('')
  const [proxyReason, setProxyReason] = useState('')
  const refresh = () => setGame(store.getGameDetail(gameId))
  useEffect(refresh, [gameId])
  if (!game) return <div className="page">找不到这场球局，可能已取消。</div>
  const me = store.getCurrentUserId()
  const mine = (game.signupList || []).find((s) => s.userId === me)
  const myState = !mine ? '' : mine.status === 'cancelled' ? 'cancelled' : mine.type
  const isOrganizer = game.organizerId === me
  const now = Date.now()
  const checkinOpen = now >= game.startTime - rules.CHECKIN_OPEN_BEFORE_MS
  const locked = checkinOpen
  const arrivedIds = new Set((game.stats.arrived || []).map((c) => c.userId))
  const notArrived = Math.max(0, game.stats.confirmedCount - game.stats.arrivedCount)
  const teams = game.stats.teams
  const conflict = (() => {
    if (myState === 'confirmed') return null
    // listMyGames 带 mySignup，可判断我已确定报名的其他场
    const mineGames = store.listMyGames().filter((g) => g.id !== gameId && g.status !== 'cancelled' && g.status !== 'settled' && g.mySignup && g.mySignup.type === 'confirmed' && g.mySignup.status !== 'cancelled')
    return rules.findSignupConflict(mineGames, game)
  })()
  const doSignup = (type) => {
    if (type === 'confirmed' && conflict) {
      Dialog.confirm({
        content: `你已报了另一场时间重叠的局（${conflict.location.name} ${fmtTime(conflict.startTime)}），先取消前一场再报这场更稳妥。确定还要报这场吗？`,
        confirmText: '确定报名', cancelText: '再想想',
        onConfirm: () => { store.signup(gameId, me, type); refresh() },
      })
      return
    }
    store.signup(gameId, me, type); refresh()
  }
  const goCheckin = (loc, label) => {
    const r = store.checkin(gameId, me, loc)
    const q = `gameId=${gameId}&ok=${r.ok ? '1' : '0'}&reason=${encodeURIComponent(r.reason || '')}` + (r.distance != null ? `&distance=${Math.round(r.distance)}` : '')
    if (!r.ok && r.reason === 'too_far') setMsg(`${label}距球场约 ${Math.round(r.distance)} 米，围栏 500 米，走到范围内再签。`)
    nav('/checkin?' + q)
  }
  const doCheckinReal = () => {
    if (!navigator.geolocation) { setMsg('浏览器不支持定位，试试球场演示位置。'); return }
    setMsg('正在取定位…')
    navigator.geolocation.getCurrentPosition(
      (pos) => goCheckin({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }, '真实位置'),
      () => { setMsg('没拿到定位：请在浏览器地址栏允许定位，或用球场演示位置。'); },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }
  const doProxy = () => {
    if (!proxyTarget) { setMsg('先选一个要代签的人。'); return }
    const r = store.proxyCheckin(gameId, proxyTarget, proxyReason.trim())
    setMsg(r.ok ? `已代签 ${proxyTarget}（已标注“发起人代签”留痕）。` : '代签失败：' + (r.error || ''))
    refresh()
  }
  const openShare = (kind) => {
    const snap = kind === 'live'
      ? { kind, arrived: game.stats.arrivedCount, fullTeams: teams.fullTeamCount, needed: teams.neededForNextTeam }
      : { kind, confirmed: game.stats.confirmedCount, threshold: game.stats.threshold, formed: game.stats.formed }
    setShare({ kind, text: shareText(game, snap) })
  }
  const copyShare = async () => {
    try { await navigator.clipboard.writeText(share.text); setMsg('分享卡文字已复制，发到群里就行。卡面数字是分享时快照，不点名任何人的鸽记录。') }
    catch { setMsg('复制失败，手动选中卡面文字复制。') }
  }
  const unarrivedConfirmed = (game.signupList || []).filter((s) => s.type === 'confirmed' && s.status !== 'cancelled' && !arrivedIds.has(s.userId))
  return (
    <div className="page">
      <h2>{game.location.name}</h2>
      <div className="muted">{fmtTime(game.startTime)} · {game.teamSize}人制 · 发起人 {game.organizerNickname} · {game.status === 'cancelled' ? '已取消' : game.status === 'settled' ? '已结算' : game.status === 'ended' ? '已提前结束（结算仍等开球+4小时）' : game.stats.formed ? '已成局' : '还差 ' + Math.max(0, game.stats.threshold - game.stats.confirmedCount) + ' 人成局'}</div>
      {game.note && <p>{game.note}</p>}
      <div className="stat-row big">
        <div><b>{game.stats.arrivedCount}</b><span>已到场</span></div>
        <div><b>{teams.fullTeamCount}</b><span>已凑满队数</span></div>
        <div><b>{teams.neededForNextTeam}</b><span>下一队还差</span></div>
        <div><b>{game.stats.confirmedCount}</b><span>确定报名</span></div>
      </div>
      <div className="progress-wrap"><ProgressBar percent={Math.min(100, Math.round((game.stats.confirmedCount / Math.max(1, game.stats.threshold)) * 100))} /></div>
      <div className="card action-zone">
        <div className="row"><b>我的状态</b><span>{myState === 'confirmed' ? '确定报名' : myState === 'watching' ? '观望中' : myState === 'cancelled' ? '已取消报名' : '还没报名'}</span></div>
        <div className="btn-row">
          {myState !== 'confirmed' && myState !== 'watching' && myState !== 'cancelled' && <Button color="primary" size="large" onClick={() => doSignup('confirmed')}>确定报名</Button>}
          {myState !== 'confirmed' && myState !== 'watching' && myState !== 'cancelled' && <Button onClick={() => doSignup('watching')}>观望</Button>}
          {myState === 'watching' && <Button color="primary" size="large" onClick={() => doSignup('confirmed')}>观望转确定报名</Button>}
          {myState === 'confirmed' && checkinOpen && <Button color="primary" size="large" onClick={doCheckinReal}>用我的真实位置签到</Button>}
          {(myState === 'confirmed' || myState === 'watching') && <Button color="danger" fill="outline" onClick={() => { store.cancelSignup(gameId, me); setMsg('已取消报名。结算前任何时间取消都不算鸽。'); refresh() }}>取消报名</Button>}
          {myState === 'cancelled' && <Button color="primary" size="large" onClick={() => doSignup('confirmed')}>重新报名</Button>}
        </div>
        {myState === 'confirmed' && !checkinOpen && <p className="muted small">签到 {fmtTime(game.startTime - rules.CHECKIN_OPEN_BEFORE_MS)} 开启，到时来这里签到。</p>}
      </div>
      {conflict && myState !== 'confirmed' && <p className="warn-text">提醒：你已报了 {conflict.location.name}（{fmtTime(conflict.startTime)}），时间重叠，报这场前建议先取消那场。</p>}
      <p className="muted">观望 {game.stats.watchingCount} 人（不计成局）· 还有 {notArrived} 人未到（只报人数，不显示位置）· 结算时刻 {fmtTime(rules.settleAtOf(game))}</p>

      <MapView center={{ lat: game.location.latitude, lng: game.location.longitude }} circle={{ lat: game.location.latitude, lng: game.location.longitude, radius: game.fenceRadiusMeters || 500 }} markers={[{ lat: game.location.latitude, lng: game.location.longitude, color: '#1a7f4b', label: '已到场 ' + game.stats.arrivedCount + ' 人' }]} height={300} bleed />
      <p className="muted small">到场地图：以球场为中心、500 米签到围栏圈；已到场头像聚合在球场点，未到场人员不显示实时位置。</p>

      <div className="card">
        <h3>签到</h3>
        <p className="muted">签到窗口：开球前 1 小时开启，到结算时刻（开球+4 小时）关闭。现在{checkinOpen ? '已开启' : '未开启（' + fmtTime(game.startTime - rules.CHECKIN_OPEN_BEFORE_MS) + ' 开启）'}。围栏内打开页面就自动签到，只在那一刻取一次位置，不后台追踪。没报名的空降到现场也可直接签到（计到场、不计守约）。</p>
        <div className="btn-row">
          <Button onClick={doCheckinReal}>用我的真实位置签到</Button>
          <Button onClick={() => goCheckin({ latitude: game.location.latitude, longitude: game.location.longitude }, '球场演示位置')}>用球场演示位置签到</Button>
        </div>
      </div>

      <h3>接波队列（按签到到场顺序组队）</h3>
      {teams.teams.length === 0 && <div className="card empty">还没人到场。先到先踢。</div>}
      {teams.teams.map((t) => (
        <div key={t.index} className="card team-card">
          <div className="row"><b>第 {t.index} 队</b><Tag color="success">{TEAM_STATUS[t.status]}</Tag></div>
          <div>{t.members.map((m) => m.nickname).join('、') || '—'}</div>
          {!t.isFull && <div className="muted">组队中：{t.size}/{game.teamSize}，还差 {t.needed} 人满队</div>}
        </div>
      ))}

      <h3>报名名单</h3>
      <div className="roster-list">
      {(game.signupList || []).filter((s) => s.status !== 'cancelled').map((s) => (
        <div key={s.id} className="roster-row">
          <span><b>{s.nickname}</b> {s.type === 'watching' ? '· 观望' : '· 确定报名'}{arrivedIds.has(s.userId) ? ' · 已到场' : ''}</span>
          {s.pigeon.label && <Tag color="danger">{s.pigeon.label}</Tag>}
        </div>
      ))}
      </div>

      <div className="btn-row">
        <Button onClick={() => openShare('recruit')}>分享招募卡</Button>
        <Button onClick={() => openShare('live')}>分享实况卡</Button>
      </div>
      {share && (
        <div className="card share-card">
          <pre>{share.text}</pre>
          <div className="btn-row">
            <Button color="primary" onClick={copyShare}>复制分享卡</Button>
            <Button onClick={() => setShare(null)}>收起</Button>
          </div>
        </div>
      )}

      {isOrganizer && (
        <div className="card">
          <h3>发起人管理</h3>
          <p className="muted small">你不能手动给任何人记鸽（鸽只能由系统在结算时产生），只有撤销权。签到开启后时间与地点锁定，只能改备注{locked ? '（现在已锁定）' : ''}。</p>
          {!edit ? <Button onClick={() => { setEdit(true); setEditNote(game.note || ''); setEditTeamSize(game.teamSize) }}>修改本场</Button> : (
            <div className="form">
              <label>备注<TextArea value={editNote} onChange={(v) => setEditNote(v)} rows={2} /></label>
              <label>赛制（每队人数）<input value={editTeamSize} onChange={(e) => setEditTeamSize(Number(e.target.value))} inputMode="numeric" /></label>
              <div className="btn-row">
                <Button color="primary" onClick={() => { const r = store.updateGame(gameId, { note: editNote, teamSize: editTeamSize }); if (r.ok) { setEdit(false); setMsg('已修改。'); refresh() } else setMsg('修改失败：' + (r.message || r.error)) }}>保存修改</Button>
                <Button onClick={() => setEdit(false)}>取消</Button>
              </div>
            </div>
          )}
          <div className="btn-row">
            <Button onClick={() => { const r = store.endGame(gameId); if (r.ok) { setMsg('已提前结束：报名与签到入口关闭，但结算仍等开球+4 小时。'); refresh() } }}>提前结束球局</Button>
            <Button color="danger" fill="outline" onClick={() => Dialog.confirm({ content: '取消整场会通知全员，本场所有报名免鸽。确定取消吗？', confirmText: '确定取消', cancelText: '再想想', onConfirm: () => { store.cancelGame(gameId); setMsg('整场已取消，全员免鸽。'); refresh() } })}>取消整场</Button>
            <Button color="danger" fill="outline" onClick={() => Dialog.confirm({ content: '退出后由最早确定报名的人接任发起人；无人报名则整场取消。确定退出吗？', confirmText: '确定退出', cancelText: '再想想', onConfirm: () => { const r = store.exitOrganizer(gameId); setMsg(r.cancelled ? '无人接任，整场已取消。' : '已退出，发起人已转交给最早确定报名的人。'); refresh() } })}>仅我退出（转交发起人）</Button>
          </div>
          <h4>代签（发起人代签，留痕）</h4>
          <div className="row2">
            <select value={proxyTarget} onChange={(e) => setProxyTarget(e.target.value)}>
              <option value="">选一个未到场报名人…</option>
              {unarrivedConfirmed.map((s) => <option key={s.userId} value={s.userId}>{s.nickname}</option>)}
            </select>
            <Input value={proxyReason} onChange={(v) => setProxyReason(v)} placeholder="代签原因（手机没电/定位异常…）" clearable />
          </div>
          <Button onClick={doProxy}>代签</Button>
          <AppealsBox gameId={gameId} onDone={refresh} />
        </div>
      )}
      {msg && <p>{msg}</p>}
    </div>
  )
}

function AppealsBox({ gameId, onDone }) {
  const [list, setList] = useState(() => store.listAppeals(gameId))
  const [note, setNote] = useState('')
  useEffect(() => setList(store.listAppeals(gameId)), [gameId])
  const pending = list.filter((a) => a.status === 'pending')
  if (!pending.length) return <p className="muted small">本场暂无待裁决申诉。</p>
  return (
    <div>
      <h4>待裁决申诉（{pending.length}）</h4>
      {pending.map((a) => (
        <div key={a.id} className="card">
          <div><b>{a.nickname}</b>：{a.reason}</div>
          <div className="muted">{fmtTime(a.createdAt)}</div>
          <Input value={note} onChange={(v) => setNote(v)} placeholder="裁决说明（撤销时必填理由，留痕）" clearable />
          <div className="btn-row">
            <Button color="primary" onClick={() => { const r = store.resolveAppeal(a.id, true, note.trim() || a.reason); if (r.ok) { setList(store.listAppeals(gameId)); onDone() } }}>通过并撤销鸽记录</Button>
            <Button color="danger" fill="outline" onClick={() => { const r = store.resolveAppeal(a.id, false, note.trim()); if (r.ok) { setList(store.listAppeals(gameId)); onDone() } }}>驳回</Button>
          </div>
        </div>
      ))}
    </div>
  )
}

export default function App() {
  const hash = useHash()
  const { parts, query } = parseRoute(hash)
  const [me, setMe] = useState(store.getCurrentUserId())
  useEffect(() => { setMe(store.getCurrentUserId()) }, [hash])
  let body = null
  if (parts.length === 0) body = <Home />
  else if (parts[0] === 'create') body = <Create />
  else if (parts[0] === 'game' && parts[1]) body = <GameDetail key={parts[1]} gameId={parts[1]} />
  else if (parts[0] === 'checkin') body = <CheckinResult query={query} />
  else if (parts[0] === 'my') body = <MyGames />
  else if (parts[0] === 'profile') body = <Profile />
  else if (parts[0] === 'appeal' && parts[1]) body = <Appeal key={parts[1]} recordId={parts[1]} />
  else if (parts[0] === 'notice') body = <Notice />
  else body = <Home />
  const unread = store.listNotifications().filter((n) => !n.read).length
  // 底部 TabBar 的激活项：详情/签到归首页，申诉归我的
  const tabKey = parts.length === 0 ? '/' : parts[0] === 'game' || parts[0] === 'checkin' ? '/' : parts[0] === 'appeal' ? '/profile' : '/' + parts[0]
  return (
    <div className="app">
      <header className="topbar">
        <div className="brand" onClick={() => nav('/')}>⚽ 踢球报名</div>
        <UserSwitcher />
      </header>
      <main>{body}</main>
      <footer className="footer">
        <span>数据只存在本浏览器 localStorage，不依赖后端。演示数据可一键恢复。</span>
        <Button size="small" onClick={() => Dialog.confirm({ content: '恢复到种子演示数据？你在本机做的所有改动都会丢掉。', confirmText: '恢复', cancelText: '取消', onConfirm: () => { store.resetDemo(); window.location.hash = '#/'; window.location.reload() } })}>恢复演示数据</Button>
      </footer>
      <div className="tabbar">
        <TabBar activeKey={tabKey} onChange={(k) => nav(k)} safeArea>
          <TabBar.Item key="/" title="首页" icon={<AppOutline />} />
          <TabBar.Item key="/create" title="发起" icon={<AddCircleOutline />} />
          <TabBar.Item key="/my" title="我的球局" icon={<UnorderedListOutline />} />
          <TabBar.Item key="/notice" title="消息" icon={<BellOutline />} badge={unread ? unread : undefined} />
          <TabBar.Item key="/profile" title="我的" icon={<UserOutline />} />
        </TabBar>
      </div>
    </div>
  )
}
