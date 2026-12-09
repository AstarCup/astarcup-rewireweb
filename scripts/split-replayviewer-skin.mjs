/**
 * Split the vendored replayviewer skin into per-mode packs so the Auto viewer
 * only downloads/decodes the assets for the ruleset it is about to play.
 *
 * Run from the web project root: node scripts/split-replayviewer-skin.mjs
 * Reads public/replayviewer/skin.osk and writes public/replayviewer/skins/*.osk
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import JSZip from "jszip";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(ROOT, "public", "replayviewer", "skin.osk");
const OUT = join(ROOT, "public", "replayviewer", "skins");

/** skin.ini is copied into every pack so each pack can be loaded standalone. */
function modeOf(name) {
  const n = name.toLowerCase();
  if (n === "skin.ini") return "*";
  if (n.startsWith("mania-")) return "mania";
  if (
    n.startsWith("taiko-") ||
    n.startsWith("taikohitcircle") ||
    n.startsWith("taikobigcircle") ||
    n.startsWith("drum-")
  ) {
    return "taiko";
  }
  if (n.startsWith("fruit-")) return "catch";
  if (
    n.startsWith("spinner") ||
    n.startsWith("default-") ||
    n.startsWith("hitcircle") ||
    n.startsWith("approachcircle") ||
    n.startsWith("hit0.") ||
    n.startsWith("hit50.") ||
    n.startsWith("hit100") ||
    n.startsWith("hit300") ||
    n.startsWith("sliderb") ||
    n.startsWith("sliderfollowcircle") ||
    n.startsWith("sliderscorepoint")
  ) {
    return "std";
  }
  return "common";
}

const zip = await JSZip.loadAsync(await readFile(SRC));
const packs = new Map([
  ["common", new JSZip()],
  ["std", new JSZip()],
  ["taiko", new JSZip()],
  ["catch", new JSZip()],
  ["mania", new JSZip()],
]);

for (const [name, entry] of Object.entries(zip.files)) {
  if (entry.dir) continue;
  const mode = modeOf(name);
  const targets = mode === "*" ? [...packs.values()] : [packs.get(mode)];
  const bytes = await entry.async("uint8array");
  for (const target of targets) target.file(name, bytes);
}

await mkdir(OUT, { recursive: true });
for (const [mode, pack] of packs) {
  const buf = await pack.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
  await writeFile(join(OUT, `${mode}.osk`), buf);
  console.log(`${mode}.osk  ${(buf.length / 1024).toFixed(0)} KB`);
}
