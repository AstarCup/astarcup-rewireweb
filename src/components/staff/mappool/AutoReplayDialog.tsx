import { useCallback, useEffect, useRef, useState } from "react";
import JSZip from "jszip";
import { Maximize2, Minimize2, Pause, Play, RotateCcw, Settings2 } from "lucide-react";
import {
  Mod,
  applyStacking,
  buildSkin,
  computeModDifficulty,
  configureWorkers,
  createReplaySession,
  generateCatchAutoReplay,
  generateManiaAutoReplay,
  generateStdAutoReplay,
  generateTaikoAutoReplay,
  loadSkin,
  md5,
  parseBeatmap,
  synthesizeAutoReplay,
  convertBeatmapToCatch,
  applyPositionOffsets,
  type CoreSession,
} from "replayviewer-js";
import stretchWorkerUrl from "replayviewer-js/stretch-worker.js?url";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { MapSelection, RawMod } from "@/lib/types";

// DT/HT 的音频变速放到 worker 里做，避免切换倍率时主线程卡顿。
configureWorkers({ stretch: stretchWorkerUrl });

const SKIN_ZIP_URL = `${import.meta.env.BASE_URL}replayviewer/skin.osk`;
const LAZER_URL = `${import.meta.env.BASE_URL}replayviewer/lazer-defaults`;

function fmtTime(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** 图池里的 mod 字符串（如 "HD+HR"）→ osu!stable mod bitmask。 */
function modBitmask(value: string | null): number {
  const tokens = (value ?? "NM")
    .split("+")
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  let mods = 0;
  for (const token of tokens) {
    const bit =
      token === "HD"
        ? Mod.Hidden
        : token === "HR"
          ? Mod.HardRock
          : token === "EZ"
            ? Mod.Easy
            : token === "DT"
              ? Mod.DoubleTime
              : token === "NC"
                ? Mod.Nightcore
                : token === "HT"
                  ? Mod.HalfTime
                  : token === "FL"
                    ? Mod.Flashlight
                    : token === "NF"
                      ? Mod.NoFail
                      : token === "SD"
                        ? Mod.SuddenDeath
                        : token === "PF"
                          ? Mod.Perfect
                          : token === "SO"
                            ? Mod.SpunOut
                            : 0;
    mods |= bit;
  }
  return mods;
}

/** userRate 用来把 DT/HT 的 1.5/0.75 倍速覆盖成图池里填的自定义倍率。 */
function userRateFor(value: string | null, raw: RawMod[] | null | undefined): number {
  const tokens = (value ?? "").split("+").map((s) => s.trim().toUpperCase());
  const base = tokens.includes("DT")
    ? 1.5
    : tokens.includes("HT")
      ? 0.75
      : tokens.includes("NC")
        ? 1.5
        : 0;
  if (base === 0) return 1;
  const mod = raw?.find((m) => ["DT", "HT", "NC"].includes(m.acronym.toUpperCase()));
  const rate = Number(mod?.settings?.speed_change);
  if (!Number.isFinite(rate) || rate <= 0) return 1;
  return Math.max(0.1, Math.min(2, rate / base));
}

/** 带下载进度的 ArrayBuffer 读取；拿不到 Content-Length 时回报 null（不定进度）。 */
async function readWithProgress(
  res: Response,
  onProgress: (ratio: number | null) => void,
): Promise<ArrayBuffer> {
  const total = Number(res.headers.get("content-length") ?? 0);
  if (!res.body || !total) {
    onProgress(null);
    return res.arrayBuffer();
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    chunks.push(value);
    loaded += value.length;
    onProgress(Math.min(1, loaded / total));
  }
  const out = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out.buffer;
}

/** Sayobot 的 .osz 直链支持 CORS；失败时回退到本站后端代理。 */
async function fetchOsz(
  sid: number,
  onProgress: (ratio: number | null) => void,
): Promise<ArrayBuffer> {
  const direct = `https://dl.sayobot.cn/beatmaps/download/novideo/${sid}`;
  try {
    const res = await fetch(direct);
    if (res.ok) {
      const buf = await readWithProgress(res, onProgress);
      const head = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
      if (head[0] === 0x50 && head[1] === 0x4b) return buf; // PK\x03\x04
    }
  } catch {
    /* 走后端代理 */
  }
  const proxy = await fetch(`/api/beatmaps/download?sid=${sid}&source=sayobot`, {
    credentials: "include",
  });
  if (!proxy.ok) throw new Error(`谱面下载失败 (${proxy.status})`);
  return readWithProgress(proxy, onProgress);
}

export interface AutoReplayDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  map: MapSelection | null;
  /** 必须在用户点击（cover 按钮）时创建，满足浏览器音频自动播放策略。 */
  audioContext: AudioContext | null;
}

export default function AutoReplayDialog({
  open,
  onOpenChange,
  map,
  audioContext,
}: AutoReplayDialogProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const sessionRef = useRef<CoreSession | null>(null);
  const loadSeqRef = useRef(0);
  const rafRef = useRef(0);
  const ctxRef = useRef<AudioContext | null>(null);
  const localCtxRef = useRef<AudioContext | null>(null);

  const [displayMap, setDisplayMap] = useState<MapSelection | null>(map);
  /** undefined = 空闲；null = 不定进度；0..1 = 下载进度 */
  const [progress, setProgress] = useState<number | null | undefined>(undefined);
  /** 播放进度 0..1 */
  const [playProgress, setPlayProgress] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  /** 自动应用图池条目的 modRawJson（含 DT 倍率等 lazer mod 参数） */
  const [applyRawMods, setApplyRawMods] = useState(true);

  useEffect(() => {
    const onChange = () => setIsFullscreen(document.fullscreenElement === stageRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // 弹窗打开时确保有可用的 AudioContext（父组件没传进来也能兜底）。
  useEffect(() => {
    if (!open) return;
    ctxRef.current = audioContext ?? localCtxRef.current;
    if (!ctxRef.current && typeof AudioContext !== "undefined") {
      try {
        localCtxRef.current = new AudioContext();
        void localCtxRef.current.resume();
        ctxRef.current = localCtxRef.current;
      } catch {
        /* 浏览器不支持时下面会显示错误 */
      }
    }
  }, [open, audioContext]);

  const stopSession = useCallback(() => {
    // 同时让进行中的异步加载失效，避免弹窗关闭后又创建出 session。
    loadSeqRef.current += 1;
    cancelAnimationFrame(rafRef.current);
    sessionRef.current?.destroy();
    sessionRef.current = null;
    setPlaying(false);
    setPlayProgress(0);
    setDurationMs(0);
    if (document.fullscreenElement === stageRef.current) {
      void document.exitFullscreen().catch(() => {});
    }
  }, []);

  const load = useCallback(
    async (target: MapSelection) => {
      stopSession();
      const seq = loadSeqRef.current;
      const ctx = ctxRef.current;
      if (!ctx) {
        setError("浏览器音频不可用，无法预览");
        setProgress(undefined);
        return;
      }
      if (!canvasRef.current) return;
      setDisplayMap(target);
      setProgress(0);
      setError("");
      try {
        void ctx.resume();
        const sid = target.beatmapsetId ?? target.beatmapId;
        const osz = await fetchOsz(sid, (ratio) => {
          if (seq === loadSeqRef.current) setProgress(ratio);
        });
        if (seq !== loadSeqRef.current) return;

        setProgress(null);
        const zip = await JSZip.loadAsync(osz);
        const osuEntries = Object.values(zip.files).filter(
          (f) => !f.dir && f.name.toLowerCase().endsWith(".osu"),
        );
        if (osuEntries.length === 0) throw new Error("图包内没有找到 .osu 文件");

        // 优先按 BeatmapID 精确匹配，退而求其次按难度名匹配，最后用第一张。
        const parsedEntries = await Promise.all(
          osuEntries.map(async (entry) => ({
            entry,
            text: new TextDecoder("utf-8").decode(await entry.async("uint8array")),
          })),
        );
        const byBid = parsedEntries.find(
          ({ text }) =>
            Number(/^BeatmapID\s*:\s*(\d+)/im.exec(text)?.[1] ?? 0) === target.beatmapId,
        );
        const byVersion = parsedEntries.find(
          ({ text }) =>
            /^Version\s*:\s*(.+)$/im.exec(text)?.[1]?.trim().toLowerCase() ===
            (target.version || "").toLowerCase(),
        );
        const picked = byBid ?? byVersion ?? parsedEntries[0];
        const chosenText = picked.text;
        // 取图包里的原始字节算 hash，确保 createReplaySession 能匹配到同一张 .osu。
        const osuBytes = await picked.entry.async("uint8array");

        const beatmap = parseBeatmap(chosenText);
        const hash = md5(osuBytes);
        const mods = modBitmask(target.modGroup);

        // 先造一个只带 mods 的空 replay，用它算出 mod 调整后的难度参数。
        const stub = synthesizeAutoReplay(beatmap, hash, [], mods);
        const modDiff = computeModDifficulty(beatmap, stub);
        // std auto 生成器要求先做 stacking；mania / catch 与 session 一致跳过。
        if (beatmap.mode === 0 || beatmap.mode === 1) applyStacking(beatmap, modDiff);

        let frames;
        if (beatmap.mode === 0) frames = generateStdAutoReplay(beatmap, modDiff);
        else if (beatmap.mode === 1) frames = generateTaikoAutoReplay(beatmap, modDiff);
        else if (beatmap.mode === 3) frames = generateManiaAutoReplay(beatmap, modDiff);
        else {
          const objects = convertBeatmapToCatch(beatmap, modDiff);
          applyPositionOffsets(objects, beatmap, modDiff);
          frames = generateCatchAutoReplay(objects, modDiff);
        }
        if (frames.length === 0) throw new Error("这张谱面没有可 Auto 的物件");
        const replay = synthesizeAutoReplay(beatmap, hash, frames, mods);
        // lazer 分支：直接把图池条目的 modRawJson 作为 replay 的 mod 配置，
        // 这样 DT 倍率 / DA 等自定义参数会真正作用到难度、判定与渲染。
        const rawMods = applyRawMods ? target.modRawJson : null;
        if (Array.isArray(rawMods) && rawMods.length > 0) {
          replay.scoreInfo = {
            mods: rawMods
              .filter((m) => m && typeof m.acronym === "string" && m.acronym.trim())
              .map((m) => ({
                acronym: m.acronym.toUpperCase(),
                ...(m.settings ? { settings: m.settings } : {}),
              })),
          };
        }
        if (seq !== loadSeqRef.current) return;

        const skinZip = await fetch(SKIN_ZIP_URL).then((r) => {
          if (!r.ok) throw new Error(`皮肤加载失败 (${r.status})`);
          return r.arrayBuffer();
        });
        const skin = await loadSkin(skinZip, ctx);
        const session = await createReplaySession({
          canvas: canvasRef.current,
          audioContext: ctx,
          replay,
          beatmapSet: osz,
          // 图源偶尔会有旧版 .osu，用选中的字节兜底，避免 hash 匹配失败。
          fetchOsuOverride: async () => osuBytes,
          skin: buildSkin(skin, undefined, { mode: replay.mode }),
          lazerDefaultsUrl: LAZER_URL,
          // raw json 里的 speed_change 已由 lazer 分支处理，避免再叠一次倍率。
          userRate:
            Array.isArray(rawMods) && rawMods.length > 0
              ? 1
              : userRateFor(target.modGroup, target.modRawJson),
        });
        if (seq !== loadSeqRef.current) {
          session.destroy();
          return;
        }
        sessionRef.current = session;
        setDurationMs(session.player.durationMs);

        session.renderer.start();
        session.player.setClockFn(session.audioSync.clockFn);
        await session.audioSync.playFrom(0);
        if (seq !== loadSeqRef.current) return;
        session.player.seek(0);
        session.player.play();
        setPlaying(true);
        setProgress(undefined);

        // 播放进度（即使暂停也持续跟踪，拖动定位后立刻反映）
        const tick = () => {
          const s = sessionRef.current;
          if (!s) return;
          if (s.player.durationMs > 0) {
            setPlayProgress(Math.min(1, s.player.currentTimeMs / s.player.durationMs));
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      } catch (err) {
        if (seq !== loadSeqRef.current) return;
        setError(err instanceof Error ? err.message : String(err));
        setProgress(undefined);
      }
    },
    [stopSession, applyRawMods],
  );

  useEffect(() => {
    if (!open || !map) return;
    let cancelled = false;
    // Radix 的 DialogContent 走 portal，等 canvas 真正挂上再开始加载。
    const start = () => {
      if (cancelled) return;
      if (!canvasRef.current) {
        requestAnimationFrame(start);
        return;
      }
      void load(map);
    };
    start();
    return () => {
      cancelled = true;
      stopSession();
    };
  }, [open, map, load, stopSession]);

  const togglePlay = useCallback(async () => {
    const s = sessionRef.current;
    if (!s) return;
    if (s.player.isPlaying) {
      s.audioSync.pause();
      s.player.pause();
      setPlaying(false);
    } else {
      await s.audioSync.playFrom(s.player.currentTimeMs);
      s.player.play();
      setPlaying(true);
    }
  }, []);

  // 空格播放 / 暂停，← → 快进倒退 5 秒（输入类控件内不拦截）
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName))) {
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        void togglePlay();
        return;
      }
      if (e.code !== "ArrowLeft" && e.code !== "ArrowRight") return;
      const s = sessionRef.current;
      if (!s || s.player.durationMs <= 0) return;
      e.preventDefault();
      const ms = Math.max(
        0,
        Math.min(
          s.player.durationMs,
          s.player.currentTimeMs + (e.code === "ArrowRight" ? 5000 : -5000),
        ),
      );
      void s.audioSync.seekTo(ms).catch(() => {});
      s.player.seek(ms);
      setPlayProgress(ms / s.player.durationMs);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, togglePlay]);

  const restart = async () => {
    const s = sessionRef.current;
    if (!s) return;
    s.player.seek(0);
    await s.audioSync.playFrom(0);
    s.player.seek(0);
    s.player.play();
    setPlaying(true);
  };

  /** 点击播放进度条定位到对应时间。 */
  const seek = async (ratio: number) => {
    const s = sessionRef.current;
    if (!s || s.player.durationMs <= 0) return;
    const ms = Math.max(0, Math.min(s.player.durationMs, ratio * s.player.durationMs));
    await s.audioSync.seekTo(ms);
    s.player.seek(ms);
    setPlayProgress(ms / s.player.durationMs);
  };

  const toggleFullscreen = () => {
    const el = stageRef.current;
    if (!el) return;
    if (document.fullscreenElement === el) {
      void document.exitFullscreen().catch(() => {});
    } else {
      void el.requestFullscreen().catch(() => {});
    }
  };

  const label =
    [displayMap?.artist, displayMap?.title].filter(Boolean).join(" - ") ||
    displayMap?.version ||
    "谱面";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl">
        <DialogHeader>
          <DialogTitle className="truncate">Auto 预览 · {label}</DialogTitle>
          <DialogDescription className="truncate">
            {displayMap?.version} · {displayMap?.modGroup || "NM"} · BID {displayMap?.beatmapId} ·
            谱面来自 Sayobot
          </DialogDescription>
        </DialogHeader>

        {/* 点开即显示的进度条：下载阶段走真实进度，解析/皮肤阶段走不定进度 */}
        {!error && progress !== undefined && (
          <div className="h-2 w-full overflow-hidden rounded-full bg-(--pc-border)">
            <div
              className={`h-full rounded-full bg-pc-teal shadow-[0_0_8px_rgba(92,184,165,0.6)] transition-[width] duration-200 ${
                progress === null
                  ? "w-1/3 animate-[pc-indeterminate_1.1s_ease-in-out_infinite]"
                  : ""
              }`}
              style={progress !== null ? { width: `${Math.round(progress * 100)}%` } : undefined}
            />
          </div>
        )}

        <div
          ref={stageRef}
          className={`relative w-full overflow-hidden rounded-xl bg-black ${
            isFullscreen ? "h-full" : "aspect-video"
          }`}
        >
          <canvas ref={canvasRef} className="h-full w-full object-contain" />
          {error && (
            <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-red-300">
              {error}
            </div>
          )}
          {/* 播放进度条：点击可跳转 */}
          <div
            role="slider"
            aria-label="播放进度"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(playProgress * 100)}
            tabIndex={0}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              void seek((e.clientX - rect.left) / rect.width);
            }}
            className="absolute inset-x-0 bottom-0 h-2 cursor-pointer bg-black/50 transition-[height] hover:h-3 focus-visible:h-3 focus-visible:outline-none"
          >
            <div
              className="h-full bg-pc-teal shadow-[0_0_8px_rgba(92,184,165,0.6)]"
              style={{ width: `${Math.round(playProgress * 100)}%` }}
            />
          </div>
          {durationMs > 0 && (
            <div className="pointer-events-none absolute bottom-4 right-3 rounded bg-black/45 px-1.5 py-0.5 text-xs tabular-nums text-white drop-shadow">
              {fmtTime(playProgress * durationMs)} / {fmtTime(durationMs)}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            size="sm"
            variant="teal"
            onClick={() => void togglePlay()}
            disabled={!sessionRef.current}
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {playing ? "暂停" : "播放"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void restart()}
            disabled={!sessionRef.current}
          >
            <RotateCcw className="h-4 w-4" />
            重播
          </Button>
          <Button size="sm" variant="outline" onClick={toggleFullscreen} aria-label="全屏">
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            全屏
          </Button>
          <Button
            size="sm"
            variant={applyRawMods ? "primary" : "outline"}
            onClick={() => setApplyRawMods((v) => !v)}
            title="把图池条目的 modRawJson 作为 lazer mod 参数应用"
          >
            <Settings2 className="h-4 w-4" />
            MOD 原始参数
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
