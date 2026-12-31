# ABOUND CREATION 工作台：给 Claude Code 的项目说明

@AGENTS.md

马来西亚设计工作室 ABOUND CREATION 的内部网页工作台。用户（老板 / 管理员）用中文沟通，回复请用中文。
正式网址：https://abound-workbench.vercel.app（Vercel Hobby，推送 main 会自动部署；偶尔不触发，需在 Vercel 手动 Create Deployment → main）。

## 技术

- Next.js 16.4.6（App Router，页面都是 client component）、React、TypeScript、Tailwind CSS v4（`src/app/globals.css` 里的 `@theme` 与 `@utility`）
- Firebase：Google 登录 + Firestore（`firestore.rules`）；服务端用 firebase-admin（`src/lib/server/`）
- Google Calendar 双向同步（`src/lib/server/gcal.ts`，专用日历「ABOUND CREATION 工作台」，syncToken）
- FCM 推送（`public/push-sw.js`）；PDF 用 html2canvas-pro + jspdf（A4 横向）
- Vercel 每日定时任务 `/api/cron/daily`（`vercel.json`，UTC 16:05 = 马来西亚 00:05）
- Node 22（`package.json` engines）；`jose` 被 override 为 5.10.0

## 常用指令

```bash
npm ci
npm run typecheck          # 每次改完都跑
npm run build              # 推送前确认 Vercel 能编译
DEMO=1 npx next dev -p 3100   # 演示模式：本地假资料（demo/），不连 Firebase，以管理员 Jp 登录
```

演示模式用 `next.config.ts` 把 Firebase 模块替换成 `demo/` 里的假实现（资料在 `demo/seed.ts`）。
改界面后用 Playwright 在演示模式截图检查：电脑 1440、1280、1024 宽，以及 `devices['iPhone 13']`；确认 `document.documentElement.scrollWidth` 不超过画面宽度。

## 目录

- `src/app/`：页面（仪表盘 `page.tsx`、`projects/`、`projects/[id]/`、`tasks/`、`calendar/`、`team/`、`settings/`、`login/`）与 `api/` 路由
- `src/components/`：`ui.tsx`（Button、Card、Modal、Segmented、StatusDot、Icon、PageHeader 等共用元件）、`AppShell.tsx`（深色外框侧边栏、手机顶栏与底部导航）、`DataProvider.tsx`（Firestore 实时资料）、`AuthProvider.tsx`（登录、角色、`t()` 翻译、`api()`）
- `src/lib/`：`types.ts`、`actions.ts`（所有写入资料的函数）、`i18n.ts`（中英文字典）、`dates.ts`（马来西亚时区日期）、`useBoardDrag.ts`（看板拖动，鼠标 + 触屏长按）
- `src/lib/server/`：只在服务端执行（firebase-admin、Calendar、推送、每日维护、回收站清理）

## 规则与惯例

- **两种语言都要加**：所有界面文字放 `src/lib/i18n.ts`，`zh` 与 `en` 两份字典都要加同一个 key。
- **日期**：一律用 `src/lib/dates.ts`（`todayStr`、`addDays`、`weekStart`），不要用 `toISOString().slice(0,10)`（会差一天）。
- **权限**：管理员（admin）与员工两种角色。员工只能改自己负责任务的 `status`、`subtasks`，以及给所在项目的任务加 `comments`。改了 `firestore.rules` 一定要提醒用户到 Firebase 控制台发布（或 `firebase deploy --only firestore:rules`），否则线上不生效。
- **删除项目**是软删除（`deletedAt`），30 天后由每日任务永久删除；`DataProvider` 会把回收站里的项目及其任务过滤掉。
- **任务快捷操作**（换状态、完成日常事务、改期、删除）一律走 `src/lib/useTaskMoves.ts`：会显示提示并可撤销；通知用 `defer()`（`src/lib/defer.ts`）延后约 5 秒才发，撤销后对方不会收到。
- **弹窗**一律用 `Modal`：表单要传 `dirty={useDirty(f)}`，取消按钮用 `<ModalCancel />`，关闭前会询问未保存内容；返回键只关弹窗。从弹窗跳到别页用 `goFromModal()`（`src/lib/modalHistory.ts`），不要直接 `router.push`。
- **筛选条件**用 `useStickyState`，返回页面时保留。
- **图片**在浏览器压缩成 JPEG（≤700 KB）后以 base64 存进 Firestore（Spark 免费额度 1 GB）。
- **机密**：不要在对话里要求或显示服务账号 JSON、Client secret 等；只放 Vercel 的 Secret 环境变量（清单见 `.env.example`）。
- **Next.js 16**：先读 `node_modules/next/dist/docs/` 再写新 API（见 AGENTS.md）。

## 视觉设计（用户已确认，保持一致）

- 主色是 Logo 红渐变：`bg-brand`（#f45a3c → #ec1c24 → #b8131b）；按钮为胶囊形，主按钮 `variant="primary"`，深色按钮 `variant="dark"`。
- 卡片白底大圆角（`Card` = `rounded-[24px]`），页面底色 `paper`，侧边栏深色。
- **页面筛选一律用「顶部长条」**：一张白卡 `bg-card rounded-[22px] p-1.5`，第一条是红渐变胶囊加数量的分类，中间一条细线，第二条是浅灰底（`!bg-well !border-transparent`）的搜索框（带 `search` 图标）与下拉框。项目页与任务页是范例，新页面照做。
- 下拉框箭头由全局 `select.field` 样式提供，不要另外加。
- 编辑任务用右侧滑出面板（`<Modal side>`）；点负责人头像会在同一面板切换成成员视图（`TaskPersonView`），不要叠加第二层。
- 窄卡片里的表格用容器查询（`@container` + `@2xl:`），不要用视窗断点，避免文字被挤压。
- **手机版像 app**：只能上下滑动，不做左右滚动区（分类换行、看板与时间线改为上下排列、表格改成名片列表）；弹窗从底部滑出（`Modal` 已处理）；输入框字体至少 16px（`globals.css` 已统一），否则 iPhone 会自动放大画面。
- 不能出现文字超出框、横向滚动或元素被裁切；手机宽度 390 时也要检查。

## Git 流程

- 不直接推 main：开分支 → commit（中文说明）→ push → 开 PR → 合并。
- 用户确认后才合并；合并后提醒 Vercel 部署。

## 待办 / 尚未决定

- 正式让员工使用前，决定 Vercel Pro（US$20/月，Hobby 不可商用）或改用 Netlify。
- 主网站做好后，绑定自订子网域（例如 desk.<网域>）。
- 任务评论的 Firestore 规则改动需要确认已发布。
- 未实作的优化想法：项目动态记录（活动日志）、任务「动态」标签、每月总结、设置页显示储存用量。
- 推送通知、Google Calendar 同步回收站项目等功能只在演示模式测过，未在正式帐号完整验证。
