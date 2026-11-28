# 踢球报名 Web 应用

小程序 8 个页面 + 全部定版规则（PRD V1.0）的 Web 转换。2026-11-28 用户决定：小程序线卡在支付宝云免费空间开通认证失败，先改 Web 应用，部署到 Vercel。

## 技术路线

- React 19 + Vite 6，Hash 路由（`#/` 首页、`#/create` 发起、`#/game/:id` 详情、`#/checkin` 签到结果、`#/my` 我的球局、`#/profile` 个人主页、`#/appeal/:id` 申诉、`#/notice` 通知）
- 数据：浏览器 `localStorage`（键 `soccer-signup-web-v1`），不依赖 uniCloud 后端；种子数据与小程序 mock 层一致（今晚 19:30 市体育中心 5 人制 12 人报名、7 人已到场；另 5 场已结算历史局 + 6 条鸽记录）
- 规则引擎：`src/lib/rules.js` 由小程序 `miniprogram/utils/rules.js` 逐字移植为 ESM，未改任何阈值；`src/lib/store.js` 移植 mock 数据层并补齐发起人动作（改局/取消整场/提前结束/代签/退出转交）与读时懒结算（开球+4 小时到点自动记鸽/守约/抵消）
- UI：antd-mobile 5.43（Button / Tag / ProgressBar / CapsuleTabs / TabBar / Dialog / Input / TextArea / Selector）+ antd-mobile-icons；视觉按小程序 app.wxss / app.json：页面底 #f4f5f4、白卡 8px 圆角、绿顶栏、底部 TabBar、灰底输入 #f7f7f7、细线分隔 #f0f0f0；主色用 CSS 变量对齐小程序 #1a7f4b（见 `src/styles.css` 的 `--adm-*`）
- 地图：Leaflet + OpenStreetMap 瓦片。首页发现地图按球局打点（灰未成局、绿已成局、橙进行中可加入）；详情到场地图以球场为中心画 500 米围栏圈、到场聚合在球场点
- 签到：浏览器 `navigator.geolocation` 定位，围栏 + 时间窗判定走规则引擎；另提供“球场演示位置签到”方便不在现场时验证流程

## 定版规则速查

合并：同场（同 POI 或 ≤500 米）且与原局开球时间相差 ≤2 小时；成局门槛 = 每队人数 ×2，不设上限；接波按签到到场顺序组队；签到窗口开球前 1 小时至开球+4 小时；结算 = 开球+4 小时，结算前取消免鸽；连续守约 5 场抵消最早 1 次鸽，中途再鸽进度清零；鸽等级 1 一级 / 2–3 二级 / 4–6 三级 / 7+ 鸽帝；不足 5 场确定报名显示“新人”不显示守约率；发起人不能手动记鸽，只能撤销；分享卡只给数字快照，不点名任何人的鸽记录。

## 本地运行

```bash
cd web
npm install
npm run dev      # 本地开发
npm test         # 规则测试（PRD 8 条验收用例）
npm run build    # 生产构建，输出 dist/
```

## 部署

Vercel：项目根目录设为本 `web/` 目录，框架 Vite，构建 `npm run build`，输出 `dist/`。见根目录 `vercel.json`（本目录内同名配置亦可）。

## 注意

- 本机演示身份：顶部可切换球友01–球友14（默认球友01，即小程序 mock 的当前用户 u1，含 5 条历史鸽记录）；换身份后刷新页面生效
- 数据只存在本浏览器，换浏览器/清缓存会回到种子数据；页脚“恢复演示数据”可一键重置
- Astryx 未接入：`@astryxdesign/core` 包带 postinstall 脚本，安装时被执行风险检查拦下，本版改用 antd-mobile + 自写 CSS（按小程序设计语言）；如需接入再定
- 小程序线保持暂停：别点 uniCloud 订单页提交，别动订阅模板、真机定位验证、类目提审
