import { useCallback, useEffect, useRef, useState } from "react";
import JSZip from "jszip";
import { Maximize2, Minimize2, Pause, Play, Volume2, VolumeX } from "lucide-react";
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
  mergeSkinAssets,
  md5,
  parseBeatmap,
  synthesizeAutoReplay,
  convertBeatmapToCatch,
  applyPositionOffsets,
  type CoreSession,
} from "replayviewer-js";
import stretchWorkerUrl from "replayviewer-js/stretch-worker.js?url";
import { Button } from "@/components/ui/button";
import { useStoredState } from "@/hooks/useStoredState";
import { toast } from "@/hooks/use-toast";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import type { MapComment, MapSelection, RawMod } from "@/lib/types";
import {
  createMiniBeatLaneOverlay,
  type MiniBeatLaneController,
} from "@/components/mappool/miniBeatLane";
import { ReplayComments, ReplayMapInfo } from "./ReplayInfoPanel";

// DT/HT 的音频变速放到 worker 里做，避免切换倍率时主线程卡顿。
configureWorkers({ stretch: stretchWorkerUrl });

const SKINS_BASE = `${import.meta.env.BASE_URL}replayviewer/skins`;
const LAZER_URL = `${import.meta.env.BASE_URL}replayviewer/lazer-defaults`;
const SKIN_CACHE_NAME = "astarcup-replayviewer-skin-v2";
const MODE_SKINS = ["std", "taiko", "catch", "mania"] as const;
const LOAD_RING_LENGTH = 2 * Math.PI * 15;

/** 渲染画质档位：auto 沿用 dpr 自动决策，其余显式指定画布像素倍率（越低越省 GPU） */
const QUALITY_LEVELS = ["auto", "smooth", "normal", "sharp"] as const;
type QualityLevel = (typeof QUALITY_LEVELS)[number];
const QUALITY_VALUES: Record<QualityLevel, number | undefined> = {
  auto: undefined,
  smooth: 1,
  normal: 1.5,
  sharp: 2,
};
const QUALITY_LABELS: Record<QualityLevel, string> = {
  auto: "自动",
  smooth: "流畅",
  normal: "标准",
  sharp: "清晰",
};

type SkinAssets = Awaited<ReturnType<typeof loadSkin>>;

/** 各皮肤包原始字节：进程内 Promise + Cache API 双缓存，按 URL 独立缓存。 */
const skinZipCache = new Map<string, Promise<ArrayBuffer>>();
function loadSkinZip(url: string): Promise<ArrayBuffer> {
  let cached = skinZipCache.get(url);
  if (!cached) {
    cached = (async () => {
      if (typeof caches !== "undefined") {
        try {
          const cache = await caches.open(SKIN_CACHE_NAME);
          const hit = await cache.match(url);
          if (hit) return await hit.arrayBuffer();
        } catch {
          /* Cache API 不可用时退回网络 */
        }
      }
      const res = await fetch(url, { cache: "force-cache" });
      if (!res.ok) throw new Error(`皮肤加载失败 (${res.status})`);
      const buf = await res.arrayBuffer();
      if (typeof caches !== "undefined") {
        try {
          const cache = await caches.open(SKIN_CACHE_NAME);
          await cache.put(url, new Response(buf.slice(0)));
        } catch {
          /* 缓存写入失败不影响使用 */
        }
      }
      return buf;
    })().catch((e) => {
      skinZipCache.delete(url);
      throw e;
    });
    skinZipCache.set(url, cached);
  }
  return cached;
}

/** 解码后的皮肤按 AudioContext + 规则集缓存：common + 当前模式包合并。 */
const skinByCtx = new WeakMap<AudioContext, Map<number, Promise<SkinAssets>>>();
function getSkin(ctx: AudioContext, mode: number): Promise<SkinAssets> {
  let byMode = skinByCtx.get(ctx);
  if (!byMode) {
    byMode = new Map();
    skinByCtx.set(ctx, byMode);
  }
  let cached = byMode.get(mode);
  if (!cached) {
    const modeName = MODE_SKINS[mode] ?? "std";
    cached = Promise.all([
      loadSkinZip(`${SKINS_BASE}/common.osk`),
      loadSkinZip(`${SKINS_BASE}/${modeName}.osk`),
    ])
      .then(([commonBuf, modeBuf]) =>
        Promise.all([loadSkin(commonBuf, ctx), loadSkin(modeBuf, ctx)]),
      )
      .then(([commonSkin, modeSkin]) => mergeSkinAssets(commonSkin, modeSkin));
    byMode.set(mode, cached);
    void cached.catch(() => byMode!.delete(mode));
  }
  return cached;
}

/** 音量同时作用于歌曲与音效（0..100 → 0..1） */
function applySessionVolume(s: CoreSession, volume: number) {
  const v = Math.max(0, Math.min(1, volume / 100));
  s.audioSync.setSongVolume(v);
  s.audioSync.setEffectsVolume(v);
}

/** 暂停时手动绘制一帧（renderer 的 _tick 时间算法，公开 API 等价实现） */
function drawCurrentFrame(s: CoreSession) {
  const mapTime =
    s.timeMapper.toMapTime(s.player.currentTimeMs) +
    s.renderer.options.audioOffsetMs * s.timeMapper.speed -
    s.renderer.oldOffsetMs;
  s.renderer.renderFrameAt(mapTime);
}

function fmtTime(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

const PREVIEW_LOGICAL_WIDTH = 1280;
const PREVIEW_LOGICAL_HEIGHT = 720;

/**
 * 画布是 object-contain 的；把浏览器坐标换算成 1280×720 的逻辑坐标。
 * 这样全屏/不同帧尺寸下，迷你轨道 hover/click 的命中区都能对上。
 */
function pointerToPreviewPoint(
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number,
): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return { x: -1, y: -1 };
  const previewAspect = PREVIEW_LOGICAL_WIDTH / PREVIEW_LOGICAL_HEIGHT;
  const boxAspect = rect.width / rect.height;
  let contentWidth = rect.width;
  let contentHeight = rect.height;
  let contentLeft = rect.left;
  let contentTop = rect.top;
  if (boxAspect > previewAspect) {
    contentWidth = rect.height * previewAspect;
    contentLeft += (rect.width - contentWidth) / 2;
  } else if (boxAspect < previewAspect) {
    contentHeight = rect.width / previewAspect;
    contentTop += (rect.height - contentHeight) / 2;
  }
  return {
    x: ((clientX - contentLeft) / contentWidth) * PREVIEW_LOGICAL_WIDTH,
    y: ((clientY - contentTop) / contentHeight) * PREVIEW_LOGICAL_HEIGHT,
  };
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

// 最近打开的谱面字节 / 选中的 .osu 内容缓存：同一张图再次打开免去重复下载与解压。
const OSZ_CACHE_LIMIT = 8;
const oszCache = new Map<number, Promise<ArrayBuffer>>();
function getOsz(sid: number, onProgress: (ratio: number | null) => void): Promise<ArrayBuffer> {
  let cached = oszCache.get(sid);
  if (!cached) {
    cached = fetchOsz(sid, onProgress).catch((e) => {
      oszCache.delete(sid);
      throw e;
    });
    if (oszCache.size >= OSZ_CACHE_LIMIT) oszCache.delete(oszCache.keys().next().value!);
    oszCache.set(sid, cached);
  }
  return cached;
}

type BeatmapFile = { text: string; bytes: Uint8Array };
const BEATMAP_CACHE_LIMIT = 32;
const beatmapFileCache = new Map<number, Promise<BeatmapFile>>();

async function parseBeatmapFile(osz: ArrayBuffer, target: MapSelection): Promise<BeatmapFile> {
  const zip = await JSZip.loadAsync(osz);
  const osuEntries = Object.values(zip.files).filter(
    (f) => !f.dir && f.name.toLowerCase().endsWith(".osu"),
  );
  if (osuEntries.length === 0) throw new Error("图包内没有找到 .osu 文件");

  // 优先按 BeatmapID 精确匹配，退而求其次按难度名匹配，最后用第一张。
  const decoder = new TextDecoder("utf-8");
  const parsedEntries = await Promise.all(
    osuEntries.map(async (entry) => {
      const bytes = new Uint8Array(await entry.async("uint8array"));
      return { bytes, text: decoder.decode(bytes) };
    }),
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
  return { text: picked.text, bytes: picked.bytes };
}

function getBeatmapFile(osz: ArrayBuffer, target: MapSelection): Promise<BeatmapFile> {
  const id = target.beatmapId;
  if (!id || id <= 0) return parseBeatmapFile(osz, target);
  let cached = beatmapFileCache.get(id);
  if (!cached) {
    cached = parseBeatmapFile(osz, target).catch((e) => {
      beatmapFileCache.delete(id);
      throw e;
    });
    if (beatmapFileCache.size >= BEATMAP_CACHE_LIMIT) {
      beatmapFileCache.delete(beatmapFileCache.keys().next().value!);
    }
    beatmapFileCache.set(id, cached);
  }
  return cached;
}

export interface AutoReplayDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  map: MapSelection | null;
  /** 该选图的评论，显示在右侧评论栏；不传时隐藏评论栏（公开页复用） */
  comments?: MapComment[];
  /** 必须在用户点击（cover 按钮）时创建，满足浏览器音频自动播放策略。 */
  audioContext: AudioContext | null;
}

export default function AutoReplayDialog({
  open,
  onOpenChange,
  map,
  comments,
  audioContext,
}: AutoReplayDialogProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const sessionRef = useRef<CoreSession | null>(null);
  const loadSeqRef = useRef(0);
  const draggingRef = useRef(false);
  const lastTapRef = useRef(0);
  const hideTimerRef = useRef<number | null>(null);
  const rafRef = useRef(0);
  const lastProgressUpdateRef = useRef(0);
  const lastDownloadUpdateRef = useRef(0);
  /** 帧耗时采样：auto 档持续低帧率时自动降到流畅档（只降一次） */
  const frameStatsRef = useRef({ last: 0, slow: 0, samples: 0 });
  const autoDowngradedRef = useRef(false);
  const seekRafRef = useRef(0);
  const pendingSeekRef = useRef<number | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const localCtxRef = useRef<AudioContext | null>(null);
  const currentMapRef = useRef<MapSelection | null>(null);
  const laneRef = useRef<MiniBeatLaneController | null>(null);
  const [quality, setQuality] = useStoredState<QualityLevel>("replayviewer_quality", "auto");
  const qualityRef = useRef(quality);
  qualityRef.current = quality;
  /** 音量百分比，默认 80%；0 即静音 */
  const [volume, setVolume] = useStoredState<number>("replayviewer_volume", 80);
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const lastVolumeRef = useRef(80);

  /** undefined = 空闲；null = 不定进度；0..1 = 下载进度 */
  const [progress, setProgress] = useState<number | null | undefined>(undefined);
  /** 当前加载阶段说明，显示在播放器上 */
  const [loadingLabel, setLoadingLabel] = useState("");
  /** 播放进度 0..1 */
  const [playProgress, setPlayProgress] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  /** 自动应用图池条目的 modRawJson（含 DT 倍率等 lazer mod 参数） */
  const [applyRawMods] = useState(true);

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

  // 音量滑杆实时生效（不重建播放器）
  useEffect(() => {
    const s = sessionRef.current;
    if (s) applySessionVolume(s, volume);
  }, [volume]);

  const stopSession = useCallback(() => {
    // 同时让进行中的异步加载失效，避免弹窗关闭后又创建出 session。
    loadSeqRef.current += 1;
    cancelAnimationFrame(rafRef.current);
    cancelAnimationFrame(seekRafRef.current);
    pendingSeekRef.current = null;
    sessionRef.current?.destroy();
    sessionRef.current = null;
    laneRef.current = null;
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
      currentMapRef.current = target;
      frameStatsRef.current = { last: 0, slow: 0, samples: 0 };
      const seq = loadSeqRef.current;
      const ctx = ctxRef.current;
      if (!ctx) {
        setError("浏览器音频不可用，无法预览");
        setProgress(undefined);
        setLoadingLabel("");
        return;
      }
      if (!canvasRef.current) return;
      setProgress(0);
      setLoadingLabel("下载谱面");
      setError("");
      try {
        void ctx.resume();
        const sid = target.beatmapsetId ?? target.beatmapId;
        const osz = await getOsz(sid, (ratio) => {
          if (seq !== loadSeqRef.current) return;
          // 下载 chunk 很多，进度显示限流到 ~12fps，避免高频重渲染
          const now = performance.now();
          if (ratio === null || now - lastDownloadUpdateRef.current >= 80) {
            lastDownloadUpdateRef.current = now;
            setProgress(ratio);
          }
        });
        if (seq !== loadSeqRef.current) return;

        setProgress(null);
        setLoadingLabel("解析图包");
        const { text: chosenText, bytes: osuBytes } = await getBeatmapFile(osz, target);
        if (seq !== loadSeqRef.current) return;

        const beatmap = parseBeatmap(chosenText);
        const hash = md5(osuBytes);
        // 解析出 mode 后立刻发起皮肤加载，与 Auto 回放生成（同步 CPU 工作）重叠
        let skinReady = false;
        const skinPromise = getSkin(ctx, beatmap.mode);
        void skinPromise.then(() => {
          skinReady = true;
        });
        const mods = modBitmask(target.modGroup);

        // 先造一个只带 mods 的空 replay，用它算出 mod 调整后的难度参数。
        const stub = synthesizeAutoReplay(beatmap, hash, [], mods);
        const modDiff = computeModDifficulty(beatmap, stub);
        // std auto 生成器要求先做 stacking；mania / catch 与 session 一致跳过。
        if (beatmap.mode === 0 || beatmap.mode === 1) applyStacking(beatmap, modDiff);

        setLoadingLabel("生成 Auto 回放 / 加载皮肤");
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
        // lazer 分支：始终带上 scoreInfo（即使 NM 也是空数组），让难度/判定/计分
        // 全部走 lazer 新分数计算，而不是 stable 的老计分路径。
        const rawMods = applyRawMods ? target.modRawJson : null;
        replay.scoreInfo = {
          mods: (Array.isArray(rawMods) ? rawMods : [])
            .filter((m) => m && typeof m.acronym === "string" && m.acronym.trim())
            .map((m) => ({
              acronym: m.acronym.toUpperCase(),
              ...(m.settings ? { settings: m.settings } : {}),
            })),
        };
        if (seq !== loadSeqRef.current) return;

        if (!skinReady) setLoadingLabel(`加载皮肤（${MODE_SKINS[beatmap.mode] ?? "std"}）`);
        const skin = await skinPromise;
        if (seq !== loadSeqRef.current) return;
        setLoadingLabel("初始化播放器");
        const session = await createReplaySession({
          canvas: canvasRef.current,
          audioContext: ctx,
          replay,
          beatmapSet: osz,
          // 图源偶尔会有旧版 .osu，用选中的字节兜底，避免 hash 匹配失败。
          fetchOsuOverride: async () => osuBytes,
          skin: buildSkin(skin, undefined, { mode: replay.mode }),
          lazerDefaultsUrl: LAZER_URL,
          // 低画质档位降低画布像素数，弱设备上直接提升帧率
          quality: QUALITY_VALUES[qualityRef.current],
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
        applySessionVolume(session, volumeRef.current);
        setDurationMs(session.player.durationMs);

        // 迷你节拍轨道：std/catch 显示，taiko/mania 不显示。
        // 画布左上角，数据完全来自谱面实际 hit object；不修改 replayviewer-js。
        if (beatmap.mode === 0 || beatmap.mode === 2) {
          try {
            const lane = createMiniBeatLaneOverlay({
              beatmap,
              mode: beatmap.mode,
              skin,
              modDiff,
            });
            laneRef.current = lane;
            session.renderer.options.hudOverlay = lane.draw;
          } catch (err) {
            console.warn("迷你节拍轨道初始化失败", err);
          }
        }

        session.renderer.start();
        session.player.setClockFn(session.audioSync.clockFn);
        await session.audioSync.playFrom(0);
        if (seq !== loadSeqRef.current) return;
        session.player.seek(0);
        session.player.play();
        setPlaying(true);
        setProgress(undefined);
        setLoadingLabel("");

        // 播放进度（即使暂停也持续跟踪，拖动定位后立刻反映）
        const tick = () => {
          const s = sessionRef.current;
          if (!s) return;
          const now = performance.now();

          // auto 档采样帧间隔：90 帧里过半超过 22ms（<45fps）就自动降一档
          const stats = frameStatsRef.current;
          if (stats.last > 0) {
            const delta = now - stats.last;
            // 忽略切后台 / 断点造成的超大间隔
            if (delta < 200) {
              stats.samples += 1;
              if (delta > 22) stats.slow += 1;
            }
            if (stats.samples >= 90) {
              if (
                !autoDowngradedRef.current &&
                qualityRef.current === "auto" &&
                stats.slow / stats.samples > 0.5
              ) {
                autoDowngradedRef.current = true;
                qualityRef.current = "smooth";
                setQuality("smooth");
                toast({ title: "帧率偏低，已自动切换到流畅画质" });
                // load() 会 stopSession 并取消当前 rAF，这里不再排下一帧
                if (currentMapRef.current) void load(currentMapRef.current);
                return;
              }
              stats.samples = 0;
              stats.slow = 0;
            }
          }
          stats.last = now;

          if (s.player.durationMs > 0) {
            const ratio = Math.min(1, s.player.currentTimeMs / s.player.durationMs);
            // 播放进度每帧都在变，但 React 状态只需 ~10fps；避免每帧重渲染整个弹窗。
            if (now - lastProgressUpdateRef.current >= 100) {
              lastProgressUpdateRef.current = now;
              setPlayProgress(ratio);
            }
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      } catch (err) {
        if (seq !== loadSeqRef.current) return;
        setError(err instanceof Error ? err.message : String(err));
        setProgress(undefined);
        setLoadingLabel("");
      }
    },
    [stopSession, applyRawMods, setQuality],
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
      // 暂停时停掉 rAF 渲染循环，只画一帧，避免空转占 GPU
      s.renderer.stop();
      drawCurrentFrame(s);
      setPlaying(false);
    } else {
      await s.audioSync.playFrom(s.player.currentTimeMs);
      s.player.play();
      s.renderer.start();
      setPlaying(true);
    }
  }, []);

  /** 暂停时 renderer 不跑 rAF；轨道 hover/固定状态变化后手动补一帧。 */
  const redrawIfPaused = useCallback(() => {
    const s = sessionRef.current;
    if (s && !s.player.isPlaying) drawCurrentFrame(s);
  }, []);

  // 控制条自动隐藏：播放中 2.5s 无操作淡出，暂停时常驻
  const showControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (!playing || draggingRef.current) return;
    hideTimerRef.current = window.setTimeout(() => {
      if (!draggingRef.current) setControlsVisible(false);
      hideTimerRef.current = null;
    }, 2500);
  }, [playing]);

  useEffect(() => {
    if (playing) showControls();
    else {
      setControlsVisible(true);
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
    }
    return () => {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
    };
  }, [playing, showControls]);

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
      if (!s.player.isPlaying) drawCurrentFrame(s);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, togglePlay]);

  /** 点击播放进度条定位到对应时间。 */
  const seek = async (ratio: number) => {
    const s = sessionRef.current;
    if (!s || s.player.durationMs <= 0) return;
    const ms = Math.max(0, Math.min(s.player.durationMs, ratio * s.player.durationMs));
    await s.audioSync.seekTo(ms);
    s.player.seek(ms);
    setPlayProgress(ms / s.player.durationMs);
    if (!s.player.isPlaying) drawCurrentFrame(s);
  };

  /** 拖动进度条时把高频 pointermove 合并到每帧一次 seek，避免连续解码卡顿。 */
  const queueSeek = (ratio: number) => {
    pendingSeekRef.current = ratio;
    if (seekRafRef.current) return;
    seekRafRef.current = requestAnimationFrame(() => {
      seekRafRef.current = 0;
      const next = pendingSeekRef.current;
      pendingSeekRef.current = null;
      if (next != null) void seek(next);
    });
  };

  const toggleMute = () => {
    if (volume > 0) {
      lastVolumeRef.current = volume;
      setVolume(0);
    } else {
      setVolume(lastVolumeRef.current > 0 ? lastVolumeRef.current : 80);
    }
  };

  /** 切换画质并立即重载（谱面已缓存，重载主要成本是音频解码） */
  const cycleQuality = () => {
    const next = QUALITY_LEVELS[(QUALITY_LEVELS.indexOf(quality) + 1) % QUALITY_LEVELS.length];
    setQuality(next);
    qualityRef.current = next;
    if (currentMapRef.current) void load(currentMapRef.current);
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

  const controlsClass = controlsVisible
    ? "opacity-100 transition-opacity duration-200"
    : "pointer-events-none opacity-0 transition-opacity duration-200";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-7xl overflow-hidden p-0">
        <div
          className={`grid grid-cols-1 lg:max-h-[88vh] lg:overflow-hidden ${
            comments !== undefined ? "lg:grid-cols-[minmax(0,1fr)_340px]" : ""
          }`}
        >
          <div className="min-w-0 lg:overflow-y-auto">
            <div
              ref={stageRef}
              onMouseMove={showControls}
              onPointerDown={showControls}
              className={`relative w-full overflow-hidden bg-black ${
            isFullscreen ? "h-full" : "aspect-video"
          }`}
        >
          <canvas
            ref={canvasRef}
            onPointerMove={(e) => {
              if (e.pointerType === "touch") return;
              const lane = laneRef.current;
              if (!lane) return;
              const point = pointerToPreviewPoint(e.currentTarget, e.clientX, e.clientY);
              if (lane.pointerMove(point.x, point.y)) redrawIfPaused();
            }}
            onPointerLeave={() => {
              const lane = laneRef.current;
              if (lane && lane.pointerLeave()) redrawIfPaused();
            }}
            onPointerUp={(e) => {
              showControls();
              const lane = laneRef.current;
              if (lane) {
                const point = pointerToPreviewPoint(e.currentTarget, e.clientX, e.clientY);
                if (lane.pointerUp(point.x, point.y, e.pointerType === "touch").handled) {
                  redrawIfPaused();
                  return;
                }
              }
              if (e.pointerType === "touch") {
                // 移动端双击暂停/播放，单击只唤出控制条
                const now = Date.now();
                if (now - lastTapRef.current < 300) {
                  lastTapRef.current = 0;
                  void togglePlay();
                } else {
                  lastTapRef.current = now;
                }
              } else {
                void togglePlay();
              }
            }}
            className="h-full w-full cursor-pointer object-contain"
          />
          {error && (
            <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-red-300">
              {error}
            </div>
          )}

          {/* 加载状态：画面中心的圆形进度环 */}
          {!error && progress !== undefined && (
            <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center">
              <div className="flex flex-col items-center gap-2 rounded-xl bg-black/55 px-5 py-4 shadow-lg">
                <svg
                  viewBox="0 0 36 36"
                  className={`h-12 w-12 ${progress === null ? "animate-spin" : "-rotate-90"}`}
                >
                  <circle
                    cx="18"
                    cy="18"
                    r="15"
                    fill="none"
                    stroke="rgba(255,255,255,0.2)"
                    strokeWidth="3"
                  />
                  <circle
                    cx="18"
                    cy="18"
                    r="15"
                    fill="none"
                    stroke="#5cb8a5"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray={
                      progress === null
                        ? `${LOAD_RING_LENGTH * 0.7} ${LOAD_RING_LENGTH}`
                        : LOAD_RING_LENGTH
                    }
                    strokeDashoffset={
                      progress === null
                        ? 0
                        : LOAD_RING_LENGTH *
                          (1 - (typeof progress === "number" ? progress : 0))
                    }
                    className="transition-[stroke-dashoffset] duration-200"
                  />
                </svg>
                <p className="text-xs font-medium text-white drop-shadow">
                  {loadingLabel || "加载中"}
                  {progress === null ? "…" : ` ${Math.round(progress * 100)}%`}
                </p>
              </div>
            </div>
          )}

          {/* 播放进度条：在播放按钮上方，大命中区可点击/拖动定位 */}
          <div
            role="slider"
            aria-label="播放进度"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(playProgress * 100)}
            tabIndex={0}
            onPointerDown={(e) => {
              draggingRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              const rect = e.currentTarget.getBoundingClientRect();
              queueSeek((e.clientX - rect.left) / rect.width);
            }}
            onPointerMove={(e) => {
              if (!draggingRef.current) return;
              const rect = e.currentTarget.getBoundingClientRect();
              queueSeek((e.clientX - rect.left) / rect.width);
            }}
            onPointerUp={(e) => {
              draggingRef.current = false;
              e.currentTarget.releasePointerCapture(e.pointerId);
              showControls();
            }}
            onPointerCancel={() => {
              draggingRef.current = false;
              showControls();
            }}
            className={`absolute inset-x-3 bottom-12 z-20 flex h-4 cursor-pointer touch-none items-center focus-visible:outline-none ${controlsClass}`}
          >
            <div className="h-1.5 w-full rounded-full bg-black/50">
              <div
                className="h-full rounded-full bg-pc-teal shadow-[0_0_8px_rgba(92,184,165,0.6)]"
                style={{ width: `${Math.round(playProgress * 100)}%` }}
              />
            </div>
          </div>
          {durationMs > 0 && (
            <div className={`pointer-events-none absolute bottom-[4.5rem] right-3 z-20 rounded bg-black/45 px-1.5 py-0.5 text-xs tabular-nums text-white drop-shadow ${controlsClass}`}>
              {fmtTime(playProgress * durationMs)} / {fmtTime(durationMs)}
            </div>
          )}

          {/* 悬浮控制：播放 / 音量在左，画质 / 全屏在右；时间在进度条上方 */}
          <Button
            size="icon"
            variant="teal"
            onClick={() => void togglePlay()}
            disabled={!sessionRef.current}
            aria-label={playing ? "暂停" : "播放"}
            title={playing ? "暂停" : "播放"}
            className={`absolute bottom-3 left-3 z-20 h-8 w-8 rounded-full bg-pc-teal/90 hover:bg-pc-teal ${controlsClass}`}
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </Button>
          {/* 音量：默认 80%，点击图标静音/恢复 */}
          <div className={`absolute bottom-3 left-14 z-20 flex h-8 items-center gap-1.5 rounded-full bg-black/45 px-2 ${controlsClass}`}>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={volume === 0 ? "取消静音" : "静音"}
              title={volume === 0 ? "取消静音" : "静音"}
              className="text-white/90 transition hover:text-white"
            >
              {volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label="音量"
              className="h-1 w-16 cursor-pointer accent-pc-teal"
            />
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={cycleQuality}
            aria-label={`画质：${QUALITY_LABELS[quality]}`}
            title={`画质：${QUALITY_LABELS[quality]}（点击切换）`}
            className={`absolute bottom-3 right-14 z-20 h-8 min-w-12 rounded-full border-white/40 bg-black/45 px-2 text-[11px] font-bold text-white hover:bg-black/65 hover:text-white ${controlsClass}`}
          >
            {QUALITY_LABELS[quality]}
          </Button>
          <Button
            size="icon"
            variant="outline"
            onClick={toggleFullscreen}
            aria-label="全屏"
            title="全屏"
            className={`absolute bottom-3 right-3 z-20 h-8 w-8 rounded-full border-white/40 bg-black/45 text-white hover:bg-black/65 hover:text-white ${controlsClass}`}
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </Button>
            </div>
            <ReplayMapInfo map={map} />
          </div>
          {comments !== undefined && <ReplayComments comments={comments} />}
        </div>
      </DialogContent>
    </Dialog>
  );
}
