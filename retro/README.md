# AstarCup Retro

把 AstarCup 赛事站重新做进一块 **Windows XP Luna 桌面**：蓝天绿草壁纸、桌面图标、Luna 任务栏与开始菜单，窗口、按钮和表单控件统一使用 Windows XP Luna 样式。

开发时连接本地后端 `http://localhost:4000`（由 Vite 代理 `/api`、`/files`），线上部署可改为 rino.ink。旧站的静态资源（手册配图、表情、历届照片）由 `/assets` 代理到 `VITE_ASSETS`（默认 `https://rino.ink`）。

生产构建默认挂在主站的 `/retro/` 下。主站导航栏、移动端抽屉和页脚提供「经典版」入口，Retro 任务栏右侧提供「返回新版」。

![首页](docs/screenshots/home.png)

## 截图

| 开始菜单 | 我的电脑 |
| --- | --- |
| ![开始菜单](docs/screenshots/start-menu.png) | ![我的电脑](docs/screenshots/mycomputer.png) |
| 显示属性 | 资讯详情 |
| ![显示属性](docs/screenshots/display-properties.png) | ![资讯详情](docs/screenshots/news-detail.png) |
| 赛程 | 选手 |
| ![赛程](docs/screenshots/schedule.png) | ![选手](docs/screenshots/players.png) |
| 图池 | 手册 |
| ![图池](docs/screenshots/mappool.png) | ![手册](docs/screenshots/guide.png) |
| 历届 | 联系我们 |
| ![历届](docs/screenshots/history.png) | ![联系我们](docs/screenshots/contact.png) |

| 事务后台 · 概览 | 事务后台 · 选图 |
| --- | --- |
| ![事务后台概览](docs/screenshots/admin.png) | ![选图管理](docs/screenshots/admin-mappool.png) |

| 事务后台 · 房间加入 | 事务后台 · 添加选图 |
| --- | --- |
| ![房间加入](docs/screenshots/admin-assignments.png) | ![添加选图](docs/screenshots/admin-add-map.png) |

## 快速开始

需要 Node.js ≥ 22，以及运行在 `http://localhost:4000` 的 AstarCup 后端（`astarcup-backend`）。经典版源码位于主站仓库的 `retro/`，依赖和 `.env` 与主站共用；以下命令均在仓库根目录执行。

```bash
npm install
npm run dev         # 主站 :5173 + 经典版 :5180
npm run dev:retro   # 只启动经典版 http://localhost:5180
npm run build       # 先构建经典版到 public/retro/，再带着 /retro/ 构建主站
npm run build:retro # 只构建经典版到 public/retro/
npm run preview     # 预览主站构建产物，经典版在 /retro/
```

根目录 `.env`（可从 `.env.example` 复制）中的相关配置：

```dotenv
VITE_BACKEND=http://localhost:4000/   # /api、/files 代理目标
VITE_ASSETS=https://rino.ink          # /assets 代理目标（旧站静态资源）
VITE_API_BASE=                        # 可选：跨源直连 API
VITE_MAIN_URL=                        # 可选：返回新版目标，默认开发 localhost:5173，生产 /
VITE_BASE_PATH=                       # 可选：生产 base，默认 /retro/；独立部署到根路径设为 /
```

- Vite 把 `/api`、`/files` 代理到 `VITE_BACKEND`，浏览器侧仍是同源请求，不触发 CORS
- `/assets` 代理到 `VITE_ASSETS`；旧站有防盗链，代理时会去掉 `Referer` / `Origin`
- 想直连线上后端时把 `VITE_BACKEND` 改成 `https://rino.ink` 即可
- `npm run preview` 也有同样的代理配置
- 主站与经典版共用根目录 `.env`，从仓库根目录执行 `npm run dev` 会同时启动 5173 和 5180

### 关于登录

本地后端的 `FRONTEND_URL` 默认是 `http://localhost:5173`，osu! OAuth 回调完成后会跳回这个地址。
cookie 只区分主机不区分端口，所以在 5173 完成登录后再打开 `http://localhost:5180` 仍处于登录态。
希望登录后直接回到本应用，可把后端 `.env` 的 `FRONTEND_URL` 改成 `http://localhost:5180`（或把本应用的 dev 端口改成 5173）。
根目录 `npm run dev` 已同时启动两个 dev server，本地开发无需分别启动。

## 部署

### 随主站部署（推荐）

生产构建默认 `base: "/retro/"`。在仓库根目录执行：

```bash
npm run build
```

构建会先把经典版输出到 `public/retro/`（生成目录，已忽略），再由主站 Vite 一起复制到 `dist/retro/`。`dist/` 可整体部署，现有 GitHub Actions / FTP 流程无需调整。

- 主站本地开发时「经典版」默认指向 `http://localhost:5180/`；生产构建默认指向 `/retro/`
- 可在主站设置 `VITE_RETRO_URL` 覆盖入口地址
- Retro 的「返回新版」默认开发指向 `http://localhost:5173/`、生产指向 `/`，可用 `VITE_MAIN_URL` 覆盖
- 在仓库根目录执行 `npm run dev` 会同时启动 5173 / 5180，登录 cookie 可共用

### 独立部署

默认构建使用 `/retro/` 子路径并输出到 `public/retro/`；独立部署到根路径时，构建前设置 `VITE_BASE_PATH=/`，再运行 `npm run build:retro`。

**方式 A：与后端同源**

将 `public/retro/` 部署到后端所在域名（例如 `https://rino.ink`），由 Web 服务器把 `/api`、`/files`、`/assets` 反代到后端/旧站，前端使用相对路径即可，cookie 登录天然可用。

**方式 B：部署到别的域名**

1. 反向代理 `/api`、`/files`、`/assets`，保持同源；或
2. 构建时设置 `VITE_API_BASE=https://rino.ink/api`，由浏览器直连。后者需要后端 `CORS_ORIGINS` 放行你的域名，并允许携带凭据；`/assets` 仍需可访问（由 `VITE_ASSETS` 代理或独立托管）。

## 已实现

### 桌面（XP Luna）

- Bliss / Luna 蓝 / 落日的 SVG 壁纸，可在「显示 属性」里切换并记住选择
- 桌面图标：单击选中、双击打开、拖动摆放（位置存 localStorage）、`Enter` 打开；应用快捷方式带 XP 小箭头
- 桌面右键菜单：排列图标、刷新、属性（移除无功能的占位项，靠近屏幕底部时会自动上移）；图标右键菜单：打开、排列图标、刷新
- 任务栏：绿色「开始」按钮、快速启动（主页 / 显示桌面）、窗口任务按钮、托盘「返回新版」切换、托盘图标与时钟；「显示桌面」再次点击会恢复上一次隐藏的窗口
- 开始菜单：高度随内容自适应；固定应用、「所有程序」、我的文档 / 我的电脑 / 控制面板 / 帮助和支持 / 运行、注销、关闭计算机；「所有程序」与「返回」使用 XP 绿色圆箭头；点击用户区可打开个人中心
- 全局快捷键：`Alt+F4` 关闭活动窗口、`F1` 打开帮助、`Esc` 关闭开始菜单与右键菜单
- 启动画面（Windows XP 风格，可点击/按键跳过）、关机画面、待机画面、重新启动

### 窗口系统（Windows XP Luna）

- 所有应用窗口、对话框和系统窗口统一使用 Windows XP Luna 蓝色外观，不再提供 EXUI / Vista 风格皮肤
- 标题栏拖动、双击最大化/还原、八向缩放热区、最小化到任务栏、最大化/还原、关闭
- 对话框与属性表（显示属性、运行、关闭计算机、关于）不占任务栏按钮
- 点击任意窗口置前并激活；活动/非活动窗口有不同的标题栏与阴影
- 拖动已最大化的窗口会先还原并跟随光标（XP 行为）
- 关闭或最小化当前窗口后自动聚焦最上层可见窗口
- 单例应用：再次打开同一个应用会聚焦已有窗口（例如从首页点开资讯详情会复用资讯窗口）
- 网页全局滚动条统一为 Windows XP Luna 样式：凹槽轨道、蓝色滑块、两端箭头按钮与悬停反馈（Chromium/WebKit；Firefox 使用 XP 同色标准滚动条）
- 应用内菜单栏（我的电脑 / 回收站 / 记事本）为可操作的 XP 菜单：点击展开、打开状态下悬停切换、点击外部或 `Esc` 关闭

新增应用只需在 [`src/lib/app-registry.tsx`](src/lib/app-registry.tsx) 的 `APPS` 里登记一项（标题、图标、尺寸、组件），再放进 `DESKTOP_ICON_APPS` / `START_PROGRAMS` 即可。

### 图标

- 桌面、开始菜单、任务栏、窗口标题栏、我的电脑和页内图标统一使用经典 Windows XP 位图（`public/xp-icons`）；桌面选中只看标签高亮，不再给图标染色；Windows 四色旗与站点 favicon 也使用 XP 徽标素材
- 应用图标主要取 [react-old-icons](https://github.com/gsnoopy/react-old-icons) 的 Windows XP 图标合集；我的电脑、我的文档、回收站、文件夹、硬盘、网络、Internet Explorer、记事本等系统核心图标取 [wieslawsoltes/WinXp](https://github.com/wieslawsoltes/WinXp) 的 Windows XP 图标资源；Windows 徽标取 [Alex313031/chromium-xp](https://github.com/Alex313031/chromium-xp) 的 `logos/xp_flag.png`；个人中心的单用户图标取自 [rw-designer](http://www.rw-designer.com/icon-detail/26000) 的公有领域 `winxpuser.ico`。图标版权归各原公司所有，本项目仅作非商业复古展示

### 控件样式

- 按钮、复选框、单选框、下拉框、标签页和窗口标题栏按钮使用 [XP.css](https://botoxparty.github.io/XP.css/) 0.2.6 的 Windows XP 主题样式与位图资源（MIT），并按本项目「input 包裹在 label 内」的表单结构做了适配；应用内弹窗（添加选图、评论、选手详情、未审核玩家等）直接使用 XP.css 的 `.window` / `.title-bar` 窗口结构与关闭按钮；许可全文见 `docs/XP.css-LICENSE.txt`
- 字体使用 Windows XP 时代的 Tahoma + 宋体（SimSun），不再使用 Vista 之后的雅黑 / Segoe UI / Consolas

### 应用

| 应用 | 数据来源 | 说明 |
| --- | --- | --- |
| AstarCup 主页 | `/api/settings`、`/api/news`、`/api/auth/me` | 赛事横幅（跟随当前壁纸）、最新资讯（含摘要）、快速启动、卫冕冠军、账号/社区卡片（含直播间）、页脚版权与相关链接 |
| 资讯 | `/api/news`、`/api/news/:slug` | 列表 + 详情，安全 Markdown 渲染；列表日期本地化、空标题兜底；详情窗口标题跟随文章 |
| 赛程 | `/api/schedules` | 赛季 / 全部赛季切换、场次统计、赛季列、选手头像与红蓝方胜负标记、房间阶段标签、比分、状态徽标与房间/直播/回放链接 |
| 选手 | `/api/users`（已结束赛季取 `?status=all`） | 默认当前赛季、赛季筛选、全部 / 已审核 / 待审核筛选、卡片 / 表格视图、卡片封面、头像、地区、PP、世界与地区排名、报名状态、赛季徽章、搜索；点击卡片/选手打开详情（雷达图、技能与自定义键值、osuID 复制、参赛赛季、osu! 主页、g0v0 信息，若接口返回） |
| 图池 | `/api/map-selections` | 赛季 / 轮次切换、按 MOD 主组分组，封面缩略图、官方 MOD 图标与配色、额外 MOD 参数、AR/CS/OD/HP/连击、物件数（接口返回时）、原创/定制/阶段标签、星级/时长/选图人、MOD 悬浮说明与「原曲名」开关、osu! 与 Sayobot 链接；当前赛季无图池时自动退回上一季 |
| 手册 | `/api/rules` | 赛季切换、更新时间，Markdown 含标题、列表、表格、链接、图片与自定义表情 |
| 历届 | `src/data/winners.json` | 赛季切换、冠亚季军卡片、赛事照片（点击查看原图） |
| 联系我们 | `/api/staff` | Staff 封面、头像、职位、类别、osu! 主页链接、人数统计，QQ 群 / Bilibili / 直播间入口与「加入招募群」 |
| 报名 | `/api/users`（POST） | osu! 登录态校验、账号信息、QQ 号与 QQ 群链接、技能自评实时雷达图、自定义键值对、手册同意、报名开关 / PP 区间 / g0v0 门禁与提示；未登录时显示居中的登录引导 |
| 个人中心 | `/api/auth/me`、`/api/me/*`、`/api/rooms`、`/api/schedules` | 账号资料、参赛赛季徽章、技能、下一场比赛预约、机器人绑定说明/绑定码/平台账号与绑定列表、g0v0 绑定状态与绑定时间、绑定/解绑；未登录时显示居中的登录引导 |
| 事务后台 | `/api/staff/stats`、`/api/admin/*`、`/api/map-selections`、`/api/replays/*` 等 | 仅管理员可用。概览含欢迎信息、赛季指标与分阶段图池统计；选图管理支持解析 URL 添加、自定图池手动登记、MOD 图标与旧后台同款 6 个 MOD 组、MOD 参数（倍率 / DA 等）与谱面属性编辑、测图标记、批量通过、评论与完整元数据；提供卡片 / 表格双视图、列表评论预览、按状态拆分的 MOD 组悬浮统计、封面加载失败占位；回放收集按 MOD 分组、仅列测图中选图并安全下载归档；比赛预约 / 对战列表 / 房间管理 / 房间加入均带赛季筛选，房间管理可批量新建删除，房间加入按岗位一键加入或退出；用户与内容列表补充状态筛选、统计条、更新时间和 Markdown 编辑器字数统计；内容管理带 Markdown 实时预览编辑器，规则编辑显示上次更新时间；系统设置可检查已结束赛季的未审核玩家 |
| 我的电脑 | — | 资源管理器外壳，列出全部 AstarCup 应用与显示属性；菜单栏 / 工具栏可刷新、关闭、打开系统信息 |
| 记事本 | localStorage | 自动保存的便签；菜单栏支持新建（带清空确认）、全选 / 剪切 / 复制 / 粘贴 / 删除、自动换行、状态栏 |
| 显示 属性 | localStorage | 壁纸（XP Luna 主题固定）、屏幕信息、确定/取消/应用 |
| 运行 | 前端路由表 | 支持 `notepad`、`explorer`、`ie`、`winver`、网址等命令 |
| 关闭计算机 | — | 待机 / 关闭 / 重新启动 |
| 回收站、关于 | — | 复古装饰窗口（带可操作菜单栏与工具栏）/ 项目说明、版权备案信息与相关链接 |

### 快捷调试参数

- `/?boot=0`：跳过启动画面，直接进桌面
- `/?boot=0&open=home,news,schedule`：预打开多个应用
- `/?open=`：空桌面（不自动打开主页）

## 目录结构

```text
src/
  App.tsx                     Provider 组装
  apps/                       应用窗口内容
    admin/                    事务后台各管理面板（含 mappool/ 选图弹窗、卡片与表格组件）
  components/
    admin/MarkdownEditor.tsx  后台 Markdown 编辑器（工具栏 + 实时预览 + 表情）
    desktop/                  壁纸图标、任务栏、开始菜单、桌面/图标右键菜单、启动/关机画面
    icons/XpIcon.tsx          XP 图标组件（全部使用 public/xp-icons 经典位图）
    mod/                      ModIcon（支持 currentColor 遮罩）、ModChips
    RadarChart.tsx            选手详情 / 报名表单的技能雷达图
    SeasonBadge.tsx           旧站赛季徽章资源与文字回退
    ui/AppBits.tsx            头像、加载/空/错误/登录提示状态
    ui/SiteFooter.tsx         页脚版权、备案与相关链接
    ui/XpMenuBar.tsx          XP 风格应用菜单栏
    window/                   窗口层与窗口框架（拖动、缩放、按钮、XP Luna 标题栏）
  data/winners.json           历届获奖选手与照片
  data/OsuModsEntries.json    osu! MOD 默认参数（构建 modRawJson）
  lib/
    api.ts                    精简 API 客户端（相对路径 /api，可选 VITE_API_BASE）
    app-registry.tsx          应用注册表 + LauncherProvider（单例复用）
    window-manager.tsx        窗口状态、z-index、焦点、最小化/最大化、尺寸约束
    system.tsx                登录态、设置、壁纸、启动/关机阶段
    markdown.ts               安全 Markdown 渲染（表格、表情、相对图片）
    mods.ts / mappool.ts      MOD 配色与图池分组 / 筛选 / 统计辅助
    seasonFilter.tsx          后台共用赛季筛选与默认当前赛季
    roomStage.ts              房间阶段与状态文案
    emoji-data.ts             自定义表情映射
    useApi.ts                 带取消/重试的 GET hook
    wallpapers.ts             壁纸清单
    assetUrl.ts               public/ 静态资源按部署 base 拼接
    site.ts / types.ts / format.ts / desktop-icons.ts
  styles/                     桌面、窗口、控件、应用样式；admin-*.css 为后台各面板补充样式
public/wallpapers/            bliss.svg / luna-blue.svg / sunset.svg
public/xp-icons/              经典 Windows XP 位图图标
scripts/sync-main.mjs         把 Retro 构建同步到主站 public/retro
```

## 已知限制 / 后续方向

- 旧站的 **裁判控制台**（`/staff-dashboard` 里的「裁判控制台」Tab，含 SSE 实时对局、聊天、比分与 AI 助手）仍留在旧站；事务后台的其余 12 个管理面板已经搬进桌面窗口
- 旧站机器人绑定确认页 `/bind` 尚未迁移；个人中心仍可生成绑定码、查看及解绑已绑定账号
- 公开选手列表的 g0v0 绑定信息依赖后端公开字段（当前公开 API 未下发），字段存在时页面会自动展示
- 选手卡片表情贴纸、公开图池的表格视图 / ZIP 打包 / OPP 深链 / Auto 预览等旧站交互尚未迁移
- 本地 OAuth 回跳地址由后端 `FRONTEND_URL` 决定（见「关于登录」）
- 刷新页面后窗口布局不保留（仅保留桌面图标位置、壁纸和记事本内容）
- 移动端做了基础自适应（窗口贴边、相对尺寸），触控拖拽/缩放手感未专门优化
- `?open=` 与 `?boot=0` 仅用于调试和截图

## 验证

- `npm run build`（TypeScript 严格检查 + Vite 构建）通过
- 用无头 Chromium 验证：图池（S1 数据与自动回退）、手册（表格 + 表情图片）、历届（照片加载）、联系我们、显示属性主题页、报名表单与模拟登录态、个人中心的下一场预约 / 绑定码 / 绑定列表 / g0v0 卡片；事务后台在模拟管理员会话下逐面板检查（两轮共 77 项断言全部通过，无控制台错误），添加选图另做 27 项专项断言（URL 解析、MOD 重算、重复检测、自定图池与提交载荷），并验证了用户通过 / 批量重置报名、系统设置保存、解析 URL 添加与编辑选图、回放按测图中筛选、创建资讯、加入 / 退出房间岗位；此前已验证窗口拖动、缩放、最小化、最大化、开始菜单、桌面右键、壁纸切换、运行、关机、资讯、赛程、选手、启动画面与移动端视口
- 本轮全局细节补充验证：全部桌面 / 系统 / 应用图标换成经典 Windows XP 位图（系统核心图标采用 XP 版本）、显示桌面与再次点击恢复、`Alt+F4`、开始菜单自适应高度与「所有程序」、桌面图标右键菜单打开应用、我的电脑 3 列应用网格与菜单栏关闭、记事本新建确认 / 自动换行 / 状态栏、图池封面缩略图与 MOD 图标 / AR / CS / OD / HP / 连击、资讯详情窗口标题、对话框不占任务栏按钮
- 本轮图标与开始菜单细化验证：Windows 徽标、开始按钮、启动画面、首页横幅与 favicon 换为 XP 四色旗素材；`XpIcon` 移除已无用的自绘 SVG 兜底与 sprite；开始菜单移除「固定项目」标题，加入「所有程序 / 返回」绿色圆箭头与高度自适应；桌面右键菜单移除占位项并修正贴底定位；后台选图表封面加载失败时回退为「无封面」占位；公开页面与事务后台的文档截图均已按当前界面重拍（后台截图使用临时管理员会话，不写入仓库）；类型检查与构建通过
- 本轮数据对齐验证：对照旧站补齐首页卫冕冠军 / 社区直播间 / 页脚版权与链接，联系页 Staff 封面与招募入口，赛程选手头像 / 赛季 / 胜负标记，图池选图人 / 物件数 / 阶段标签 / 原曲名 / MOD 说明，选手封面卡片 / 赛季筛选 / 详情雷达，报名 QQ 群与技能雷达预览，个人中心 g0v0 与机器人绑定信息；后台选图管理改为卡片 / 表格双视图，补评论预览与分组状态统计，规则编辑显示更新时间。用无头 Chromium 抽查了首页、赛程、图池、选手、联系、报名、个人中心与后台选图，`npx tsc --noEmit` 与 `npm run build` 通过，文档截图已按当前界面重拍
- 本轮主站集成与滚动条验证：Chromium flex 滚动容器下自定义滚动条每端重复渲染的两个 XP 箭头已隐藏；Retro 生产构建 base 改为 `/retro/` 并已同步到主站 `public/retro/`；无头 Chromium 验证主站导航栏「经典版」→ Retro 桌面 → 任务栏「返回新版」→ 主站，移动端抽屉入口可见，主站构建与 preview 中的 `/retro/` 均可访问
- 本轮纯 XP 主题验证：移除 EXUI / QQ2010 窗口与主题切换，所有窗口统一为 XP Luna；按钮、复选框、单选框、下拉框、标签页与窗口标题栏按钮改用 XP.css 0.2.6 的 Windows XP 样式与位图资源；界面字体改为 Tahoma + 宋体；后台圆角胶囊、玻璃质感与卡片阴影改为 XP 式方角徽标与平面卡片。用无头 Chromium 验证了首页、开始菜单、显示 属性、选手列表与详情弹窗、选图管理与添加选图；应用内弹窗（添加选图、评论、选手详情、未审核玩家）改用 XP.css 的 `.window` / `.title-bar` 结构与关闭按钮；公开页面与事务后台文档截图均已按当前界面重拍
- 本轮图池排版重做：以曲名 / 难度作为主信息，MOD 位缩为行内小徽标，阶段与原创 / 定制标签移到封面，谱师 / 选图人 / 备注统一到次信息行，操作链接收窄为右侧竖排；MOD 分组标题改为浅色 XP 栏。AR / CS / OD / HP 单独做成高一级的属性块，星级 / BPM / 时长 / 连击 / 物件收在属性块右侧作为次级信息；文档截图已更新
- 后台选图卡片曲名改为单行展示：标题未超出时静止，超出卡片宽度时悬停或键盘聚焦后才以跑马灯无缝循环滚动，移开后停在当前进度；用无头 Chromium 注入模拟管理员会话验证了长标题（双份文本、悬停才播放）与短标题（不滚动）两种情况，类型检查通过
- 本轮整合进主站仓库：经典版源码、静态资源、截图与文档迁入 `retro/`，移除独立同步脚本与重复依赖配置，与主站共用根目录 `.env` 和 Node 依赖；根目录 `npm run build` 依次构建 `public/retro/` 与 `dist/retro/`，`npm run dev` 同时启动 5173 / 5180；已用无头 Chromium 通过主站 preview 的 `/retro/` 打开经典版桌面，根目录 `npm run lint` 与 `npm run build` 通过
- 本轮名称拼写检查：主站与经典版对外文案统一为 `AstarCup`，修正浏览器标题 / metadata / manifest / 桌面图标与窗口标题 / 启动画面 / 界面占位示例 / README 中的 `Astracup`、`AstraCup`；经典版本地存储键迁移到 `astarcup-retro:` 前缀并保留原数据，PWA 升级时清理旧拼写缓存；桌面图标标签宽度同步调整，避免 `AstarCup 主页` 折行；文档截图已按当前界面重拍
