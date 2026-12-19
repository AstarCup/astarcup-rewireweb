// 一条命令同时启动主站（5173）与经典版 Retro（5180）。
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const viteBin = path.join(
  root,
  "node_modules",
  ".bin",
  process.platform === "win32" ? "vite.cmd" : "vite",
);

const apps = [
  { name: "web", args: [] },
  { name: "retro", args: ["--config", "retro/vite.config.ts"] },
];

let shuttingDown = false;

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) child.kill("SIGTERM");
  }
  setTimeout(() => process.exit(code), 500).unref();
}

const children = apps.map(({ name, args }) => {
  const child = spawn(viteBin, args, {
    cwd: root,
    stdio: "inherit",
    env: process.env,
    shell: process.platform === "win32",
  });
  child.on("exit", (code, signal) => {
    if (shuttingDown) return;
    console.error(
      `[dev] ${name} 已退出${code != null ? `（退出码 ${code}）` : signal ? `（${signal}）` : ""}`,
    );
    shutdown(code ?? 0);
  });
  return child;
});

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
