import { defineConfig, loadEnv, type ProxyOptions } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

const retroRoot = fileURLToPath(new URL(".", import.meta.url));
const repoRoot = fileURLToPath(new URL("..", import.meta.url));

// /api 与 /files 走同源代理（cookie 登录态天然可用），后端地址由 VITE_BACKEND 指定。
export default defineConfig(({ command, mode, isPreview }) => {
  // 与主站共用仓库根目录的 .env
  const env = loadEnv(mode, repoRoot, "VITE_");
  // 后端地址（默认本地）；静态资源单独指向旧站，因为本地后端不提供 /assets
  const backend = env.VITE_BACKEND || "http://localhost:4000";
  const assets = env.VITE_ASSETS || "https://rino.ink";
  // 生产构建默认挂到主站 /retro/ 下；本地开发保持根路径。
  // 独立部署到根路径时可用 VITE_BASE_PATH=/ 覆盖。
  const base = env.VITE_BASE_PATH || (command === "build" || isPreview ? "/retro/" : "/");
  // 旧站 /assets 有防盗链：带 localhost 的 Referer 会 404，代理时去掉。
  const proxy: Record<string, ProxyOptions> = {
    "/api": { target: backend, changeOrigin: true },
    "/files": { target: backend, changeOrigin: true },
    "/assets": {
      target: assets,
      changeOrigin: true,
      configure: (proxyServer) => {
        proxyServer.on("proxyReq", (proxyReq) => {
          proxyReq.removeHeader("referer");
          proxyReq.removeHeader("origin");
        });
      },
    },
  };

  return {
    root: retroRoot,
    base,
    plugins: [react()],
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
    server: {
      // 主站使用 5173，Retro 使用 5180
      port: 5180,
      proxy,
    },
    preview: {
      port: 5181,
      proxy,
    },
    build: {
      // 构建后由主站 Vite 一起复制到 dist/retro
      outDir: fileURLToPath(new URL("../public/retro", import.meta.url)),
      emptyOutDir: true,
    },
  };
});
