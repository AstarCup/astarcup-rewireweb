/**
 * Download the sample skin + lazer fallback assets used by replayviewer-js.
 *
 * replayviewer-js ships only its JS bundle on npm; skins/hitsounds must be
 * supplied by the host. This script vendors the upstream repo's assets into
 * `public/replayviewer/` so the in-app Auto viewer works offline (no CDN).
 *
 * Run from the web project root: node scripts/fetch-replayviewer-assets.mjs
 */

import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import JSZip from "jszip";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", "replayviewer");
const REPO = "OCLR-dev/replayviewer-js";
const REF = "main";
const PREFIXES = ["assets/skin/", "assets/lazer-defaults/"];

const treeRes = await fetch(`https://api.github.com/repos/${REPO}/git/trees/${REF}?recursive=1`, {
  headers: { "User-Agent": "astarcup-asset-fetch" },
});
if (!treeRes.ok) throw new Error(`GitHub tree failed: ${treeRes.status}`);
const tree = await treeRes.json();
const files = tree.tree.filter(
  (entry) => entry.type === "blob" && PREFIXES.some((p) => entry.path.startsWith(p)),
);
console.log(`Downloading ${files.length} asset files…`);

let done = 0;
let failed = 0;
const queue = [...files];
const workers = Array.from({ length: 8 }, async () => {
  for (;;) {
    const entry = queue.shift();
    if (!entry) return;
    const rel = relative("assets", entry.path);
    const dest = join(OUT, rel);
    try {
      const res = await fetch(`https://raw.githubusercontent.com/${REPO}/${REF}/${entry.path}`, {
        headers: { "User-Agent": "astarcup-asset-fetch" },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await mkdir(dirname(dest), { recursive: true });
      await writeFile(dest, Buffer.from(await res.arrayBuffer()));
      done += 1;
    } catch (err) {
      failed += 1;
      console.error(`FAIL ${entry.path}: ${err.message}`);
    }
  }
});
await Promise.all(workers);

// Vite 会把文件名里的 @ 编码成 %40，静态中间件匹配不到（返回 index.html），
// 导致 loadSkinFromDir 解码失败。改打成一个 .osk 让 loadSkin 直接从 zip 读。
const skinDir = join(OUT, "skin");
const zip = new JSZip();
for (const name of await readdir(skinDir)) {
  const full = join(skinDir, name);
  zip.file(name, await readFile(full));
}
const skinZip = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
await writeFile(join(OUT, "skin.osk"), skinZip);
await rm(skinDir, { recursive: true, force: true });
console.log(`Packed skin.osk (${(skinZip.length / 1024 / 1024).toFixed(1)} MB)`);
// Split into per-mode packs so the viewer only loads what the current ruleset needs.
await import("./split-replayviewer-skin.mjs");
console.log(`Done: ${done} ok, ${failed} failed → ${OUT}`);
if (failed > 0) process.exitCode = 1;
