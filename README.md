# AstarCup Web

AstarCup 赛事站前端，包含两套界面：

- **新版主站**：`src/`，Vite + React。
- **经典版 Retro**：`retro/`，Windows XP Luna 桌面，构建后挂载在主站 `/retro/` 下；详细说明见 [retro/README.md](retro/README.md)。

两套界面共用同一个仓库、根目录的 Node 依赖和 `.env`，由同一条构建流程输出。

## 快速开始

需要 Node.js ≥ 22，以及运行在 `http://localhost:4000` 的 AstarCup 后端（`astarcup-backend`）。

```bash
npm install
npm run dev          # 主站 http://localhost:5173 + 经典版 http://localhost:5180
npm run dev:web      # 只启动主站
npm run dev:retro    # 只启动经典版
npm run lint         # 主站与经典版的 TypeScript 检查 + ESLint
npm run build        # 构建经典版和主站，一条命令输出完整 dist/
npm run preview      # 预览 dist/，经典版位于 /retro/
npm run preview:retro  # 单独预览经典版构建产物（:5181/retro/）
```

`npm run build` 会先把经典版输出到 `public/retro/`（该目录由构建生成，不入库），再构建主站并复制到 `dist/retro/`，因此 GitHub Actions 的构建与 FTP 发布流程无需额外步骤。

## 配置

复制 `.env.example` 为 `.env`。主站与经典版共同读取根目录的 `VITE_*` 配置：

- `VITE_BACKEND`：本地开发的 `/api`、`/files` 代理目标。
- `VITE_RETRO_URL`：主站「经典版」入口地址，生产默认 `/retro/`，开发默认 `http://localhost:5180/`。
- `VITE_ASSETS`：经典版 `/assets` 代理目标，默认 `https://rino.ink`。
- `VITE_MAIN_URL`：经典版「返回新版」地址，默认开发 `http://localhost:5173/`、生产 `/`。
- `VITE_API_BASE`、`VITE_BASE_PATH`：经典版独立部署到其它域名 / 根路径时使用。

## 目录

```text
src/                   主站源码
retro/                 经典版 Retro 源码、静态资源与文档
  src/                 Retro 应用
  public/              Retro 静态资源
  docs/                Retro 文档截图
scripts/               构建与开发辅助脚本
public/                主站静态资源；public/retro/ 为生成的经典版产物
```
