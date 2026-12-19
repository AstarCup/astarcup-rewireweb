import { convertBeatmapToMania } from "replayviewer-js";
import type {
  BeatmapData,
  ManiaSkinSection,
  ModDifficulty,
  SkinAssets,
  SkinConfig,
  Slider,
} from "replayviewer-js";

/**
 * Replayview 左上角的迷你节拍轨道。
 *
 * 目前由 AutoReplayDialog 在 std/catch 显示；taiko 和 mania 不显示。
 * 节拍数据来自谱面本身：
 *  - std/catch：.osu 的 hit object（circle / slider / spinner），combo 编号按
 *    new-combo 规则计算；slider 长度 = 单滑条时长 × slides。
 *  - mania：convertBeatmapToMania 得到的 note / hold；combo 编号使用 tap note
 *    上的 new-combo 标记，hold 顺延（mania 的 hold 行没有 new-combo 标记）。
 *
 * 轨道只负责画，不参与判定；与 replayviewer 的 HUD 一样由 hudOverlay 每帧调用。
 * 不修改 vendored replayviewer-js。
 */

const DEFAULT_COMBO_COLORS = ["#e879a0", "#68b3f0", "#f7e04a", "#90e070", "#f08040"];
const CATCH_FRUIT_STEMS = ["fruit-pear", "fruit-grapes", "fruit-apple", "fruit-orange"] as const;

// 画布逻辑坐标 1280×720；这是左上角一条 420×56 的小轨道。
const LANE_X = 16;
const LANE_Y = 16;
// 约 60% canvas 宽（1280 逻辑像素）
const LANE_W = 768;
const LANE_H = 56;
const LANE_RADIUS = 10;
const LANE_RIGHT_PAD = 4;
const LANE_LOOKAHEAD_MS = 2200;
const LANE_CONTENT_INSET_Y = 4;
const LANE_HOVER_SCALE = 1.6;
/** 基础 note 头部（含数字）整体放大到原来的 1.2 倍。 */
const NOTE_BASE_SCALE = 1.2;
const POST_HIT_RING_COLOR = "#ffe14a";
const POST_HIT_POP_MS = 180;
const POST_HIT_POP_HOLD_MS = 30;
const NOTE_POP_SCALE = 0.5;
const BAR_FILL_OPACITY = 0.6;
const END_CIRCLE_POP_SCALE = 0.1;
const TARGET_LINE_POP_SCALE = 2;
const REPEAT_MARKER_SIZE = 16;
const STD_HEAD_HEIGHT = 24 * NOTE_BASE_SCALE;
const MANIA_HEAD_HEIGHT = 20;
const STD_DIGIT_HEIGHT = 14 * NOTE_BASE_SCALE;
const MANIA_DIGIT_HEIGHT = 12;

const LANE_CONTENT_LEFT = LANE_X + 1;
const LANE_CONTENT_RIGHT = LANE_X + LANE_W - LANE_RIGHT_PAD;
// 打击点在轨道左侧 1/4 处；左边 1/4 是打击后的黄色外圈过渡区。
const LANE_TARGET_X = LANE_X + LANE_W * 0.25;
const LANE_CENTER_Y = LANE_Y + LANE_H / 2;
const LANE_PX_PER_MS = (LANE_CONTENT_RIGHT - LANE_TARGET_X) / LANE_LOOKAHEAD_MS;
const LANE_POST_HIT_MS = (LANE_TARGET_X - LANE_CONTENT_LEFT) / LANE_PX_PER_MS;

interface LaneGraphic {
  source: CanvasImageSource;
  width: number;
  height: number;
}

export interface MiniBeatLaneInput {
  beatmap: BeatmapData;
  mode: BeatmapData["mode"];
  skin: SkinAssets;
  modDiff: ModDifficulty;
}

export interface MiniBeatLaneController {
  /** 作为 renderer.options.hudOverlay 使用。 */
  draw: (ctx: CanvasRenderingContext2D, timeMs: number) => void;
  /** 鼠标/笔在画布移动时调用（逻辑坐标）；返回是否需要重绘。 */
  pointerMove: (x: number, y: number) => boolean;
  pointerLeave: () => boolean;
  /** 画布 pointerup 调用。handled=true 表示这次点击应被轨道消费，不再触发播放/暂停。 */
  pointerUp: (
    x: number,
    y: number,
    touch: boolean,
  ) => { handled: boolean; changed: boolean };
}

type LaneKind = "circle" | "slider" | "spinner" | "hold";

interface LaneObject {
  start: number;
  end: number;
  kind: LaneKind;
  head: LaneGraphic | null;
  headOverlay: LaneGraphic | null;
  /** 打击后使用的黄色外圈。 */
  headOverlayYellow: LaneGraphic | null;
  headHeight: number;
  headWidth: number;
  fallback: "circle" | "rect";
  comboNumber: number;
  barColor: string;
  /** 每个 slider repeat 的时间点（长条上的返回标记）。 */
  repeats: number[];
}

interface BeatLine {
  time: number;
  /** 小节的第一个 1/4 拍，画得更明显。 */
  major: boolean;
}

interface DigitSet {
  glyphs: LaneGraphic[];
}

const tintCache = new WeakMap<ImageBitmap, Map<string, LaneGraphic>>();
const averageColorCache = new WeakMap<ImageBitmap, string>();

function skinGraphic(skin: SkinAssets, stem: string): LaneGraphic | undefined {
  const hi = skin.images.get(`${stem}@2x.png`);
  if (hi !== undefined) return { source: hi, width: hi.width, height: hi.height };
  const lo = skin.images.get(`${stem}.png`);
  if (lo !== undefined) return { source: lo, width: lo.width, height: lo.height };
  return undefined;
}

/** 乘色染色；结果缓存，每帧只 drawImage。 */
function tintGraphic(graphic: LaneGraphic, color: string): LaneGraphic {
  const bitmap = graphic.source;
  if (!(bitmap instanceof ImageBitmap)) return graphic;
  let byColor = tintCache.get(bitmap);
  if (byColor === undefined) {
    byColor = new Map();
    tintCache.set(bitmap, byColor);
  }
  const cached = byColor.get(color);
  if (cached !== undefined) return cached;

  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (ctx === null) return graphic;
    ctx.drawImage(bitmap, 0, 0);
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, bitmap.width, bitmap.height);
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(bitmap, 0, 0);
    const result: LaneGraphic = { source: canvas, width: bitmap.width, height: bitmap.height };
    byColor.set(color, result);
    return result;
  } catch {
    return graphic;
  }
}

/** 取贴图的大致主色，用于 mania hold 的长条。 */
function averageColor(bitmap: ImageBitmap): string {
  const cached = averageColorCache.get(bitmap);
  if (cached !== undefined) return cached;
  try {
    const size = 8;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (ctx === null) return "rgba(255, 255, 255, 0.6)";
    ctx.drawImage(bitmap, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;
    let r = 0;
    let g = 0;
    let b = 0;
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      if ((data[i + 3] ?? 0) < 128) continue;
      r += data[i] ?? 0;
      g += data[i + 1] ?? 0;
      b += data[i + 2] ?? 0;
      count += 1;
    }
    if (count === 0) return "rgba(255, 255, 255, 0.6)";
    const color = `rgb(${Math.round(r / count)}, ${Math.round(g / count)}, ${Math.round(b / count)})`;
    averageColorCache.set(bitmap, color);
    return color;
  } catch {
    return "rgba(255, 255, 255, 0.6)";
  }
}

function comboPalette(skin: SkinAssets): readonly string[] {
  return skin.config.comboColors.length > 0 ? skin.config.comboColors : DEFAULT_COMBO_COLORS;
}

/**
 * 与 std HitObjectRenderer / taiko converter 相同的 combo 规则：
 * spinner 不占编号、不推进颜色组；new combo 重置编号并推进颜色组（含 comboSkip）。
 */
function buildComboData(beatmap: BeatmapData): { numbers: number[]; indices: number[] } {
  const objects = beatmap.hitObjects;
  const numbers = new Array<number>(objects.length);
  const indices = new Array<number>(objects.length);
  let current = 0;
  let colorIndex = -1;
  for (let i = 0; i < objects.length; i += 1) {
    const obj = objects[i]!;
    if (obj.type === "spinner") {
      numbers[i] = 0;
      indices[i] = Math.max(0, colorIndex);
      continue;
    }
    if (i === 0 || obj.newCombo) {
      current = 1;
      colorIndex += 1 + obj.comboSkip;
    } else {
      current += 1;
    }
    numbers[i] = current;
    indices[i] = Math.max(0, colorIndex);
  }
  return { numbers, indices };
}

/**
 * 1/4 拍线：每个未继承 timing point 按 beatLength 生成一拍一条线，
 * meter 的第一拍标为 major（小节线）。和 taiko 的 bar line 一样忽略 SV。
 */
function buildBeatLines(beatmap: BeatmapData, endTime: number): BeatLine[] {
  const timingPoints = beatmap.timingPoints.filter((tp) => !tp.inherited && tp.beatLength > 0);
  if (timingPoints.length === 0) return [];
  const limit = endTime + LANE_LOOKAHEAD_MS + 2000;
  const lines: BeatLine[] = [];
  const MAX_LINES = 200000;

  for (let i = 0; i < timingPoints.length; i += 1) {
    const tp = timingPoints[i]!;
    const next = i + 1 < timingPoints.length ? timingPoints[i + 1]!.time : limit;
    const meter = Math.max(1, tp.meter);
    let beatIndex = 0;
    for (let t = tp.time; t < next; t += tp.beatLength) {
      lines.push({ time: t, major: beatIndex % meter === 0 });
      beatIndex += 1;
      if (lines.length >= MAX_LINES) return lines;
    }
  }
  return lines;
}

const sliderDurationCache = new WeakMap<Slider, number>();

/** 单次滑条时长（beatmap ms），与 replayviewer-js 的 slideDurationMs 同算法。 */
function sliderDurationMs(beatmap: BeatmapData, slider: Slider): number {
  const cached = sliderDurationCache.get(slider);
  if (cached !== undefined) return cached;
  let baseBeatLength = 500;
  let svMultiplier = 1;
  for (const tp of beatmap.timingPoints) {
    if (tp.time > slider.time) break;
    if (!tp.inherited) {
      baseBeatLength = tp.beatLength;
      svMultiplier = 1;
    } else {
      svMultiplier = Math.max(0.1, Math.min(10, -100 / tp.beatLength));
    }
  }
  const velocity = (100 * beatmap.sliderMultiplier * svMultiplier) / baseBeatLength;
  const duration = velocity > 0 ? slider.length / velocity : 1000;
  sliderDurationCache.set(slider, duration);
  return duration;
}

function buildStdOrCatchLane(
  beatmap: BeatmapData,
  mode: 0 | 2,
  skin: SkinAssets,
): LaneObject[] {
  const palette = comboPalette(skin);
  const { numbers, indices } = buildComboData(beatmap);
  const hitCircle = skinGraphic(skin, "hitcircle");
  const hitCircleOverlay = skinGraphic(skin, "hitcircleoverlay");
  const sliderStartCircle = skinGraphic(skin, "sliderstartcircle");
  const sliderStartOverlay = skinGraphic(skin, "sliderstartcircleoverlay");
  const spinnerCircle = skinGraphic(skin, "spinner-circle");
  const banana = skinGraphic(skin, "fruit-bananas");
  const bananaOverlay = skinGraphic(skin, "fruit-bananas-overlay");
  const catchFruits = CATCH_FRUIT_STEMS.map((stem) => ({
    base: skinGraphic(skin, stem),
    overlay: skinGraphic(skin, `${stem}-overlay`),
  }));

  const out: LaneObject[] = [];
  for (let i = 0; i < beatmap.hitObjects.length; i += 1) {
    const obj = beatmap.hitObjects[i]!;
    const isSpinner = obj.type === "spinner";
    let end = obj.time;
    const repeats: number[] = [];
    if (obj.type === "slider") {
      const oneSlide = sliderDurationMs(beatmap, obj);
      end = obj.time + oneSlide * obj.slides;
      for (let repeat = 1; repeat < obj.slides; repeat += 1) {
        repeats.push(obj.time + oneSlide * repeat);
      }
    } else if (isSpinner) {
      end = obj.endTime;
    }

    let head: LaneGraphic | null = null;
    let overlay: LaneGraphic | null = null;
    let barColor: string;
    let kind: LaneKind;
    if (obj.type === "slider") kind = "slider";
    else if (isSpinner) kind = "spinner";
    else kind = "circle";

    if (mode === 0) {
      if (isSpinner) {
        head = spinnerCircle ?? hitCircle ?? null;
        overlay = null;
        barColor = "#ffffff";
      } else {
        const base = obj.type === "slider" ? (sliderStartCircle ?? hitCircle) : hitCircle;
        const baseOverlay =
          obj.type === "slider"
            ? (sliderStartOverlay ?? hitCircleOverlay)
            : hitCircleOverlay;
        const color = palette[(indices[i] ?? 0) % palette.length]!;
        head = base ? tintGraphic(base, color) : null;
        overlay = baseOverlay ?? null;
        barColor = color;
      }
    } else if (isSpinner) {
      head = banana ?? catchFruits[0]?.base ?? null;
      overlay = bananaOverlay ?? null;
      barColor = "#fff000";
    } else {
      const fruit = catchFruits[i % CATCH_FRUIT_STEMS.length]!;
      const color = palette[(i + 1) % palette.length]!;
      head = fruit.base ? tintGraphic(fruit.base, color) : null;
      overlay = fruit.overlay ?? null;
      barColor = color;
    }

    const headHeight = STD_HEAD_HEIGHT;
    const headWidth = head !== null
      ? headHeight * (head.width / head.height)
      : headHeight;
    out.push({
      start: obj.time,
      end,
      kind,
      head,
      headOverlay: overlay,
      headOverlayYellow: overlay ? tintGraphic(overlay, POST_HIT_RING_COLOR) : null,
      headHeight,
      headWidth,
      fallback: "circle",
      comboNumber: isSpinner ? 0 : (numbers[i] ?? 0),
      barColor,
      repeats,
    });
  }
  return out;
}

function findManiaSection(skin: SkinAssets, totalColumns: number): ManiaSkinSection | undefined {
  return skin.config.maniaSections.find((section) => section.keys === totalColumns);
}

/** lazer 的默认 mania note 贴图选择规则（中间列特殊、边缘交替 1/2）。 */
function maniaTextureSuffix(totalColumns: number, column: number): "1" | "2" | "S" {
  const columnCount = Math.max(1, totalColumns);
  if (columnCount % 2 === 1 && column === Math.floor(columnCount / 2)) return "S";
  const distToEdge = Math.min(column, columnCount - 1 - column);
  return distToEdge % 2 === 0 ? "1" : "2";
}

function firstGraphic(skin: SkinAssets, stems: (string | undefined)[]): LaneGraphic | undefined {
  for (const stem of stems) {
    if (!stem) continue;
    const graphic = skinGraphic(skin, stem);
    if (graphic !== undefined) return graphic;
  }
  return undefined;
}

function buildManiaLane(
  beatmap: BeatmapData,
  skin: SkinAssets,
  modDiff: ModDifficulty,
): LaneObject[] {
  const converted = convertBeatmapToMania(beatmap, modDiff);
  const totalColumns = converted.totalColumns;
  const section = findManiaSection(skin, totalColumns);
  const lookups = section?.imageLookups;
  const out: LaneObject[] = [];
  let combo = 0;

  for (let idx = 0; idx < converted.objects.length; idx += 1) {
    const obj = converted.objects[idx]!;
    const isHold = obj.kind === "hold";
    const start = isHold ? obj.startTime : obj.time;
    const end = isHold ? obj.endTime : start;

    // mania hold 行没有 new-combo 位；tap note 用谱面里的 new-combo 标记。
    if (isHold) {
      combo = idx === 0 ? 1 : combo + 1;
    } else {
      const source = beatmap.hitObjects[obj.sourceIndex];
      const newCombo = source !== undefined && source.type === "circle" && source.newCombo;
      combo = idx === 0 || newCombo ? 1 : combo + 1;
    }

    const suffix = maniaTextureSuffix(totalColumns, obj.column).toLowerCase();
    const noteLookup = lookups?.[`noteimage${obj.column}`];
    const headLookup = lookups?.[`noteimage${obj.column}h`];
    const bodyLookup = lookups?.[`noteimage${obj.column}l`];
    const head = firstGraphic(
      skin,
      isHold
        ? [headLookup, noteLookup, `mania-note${suffix}h`, `mania-note${suffix}`, "mania-note1"]
        : [noteLookup, `mania-note${suffix}`, "mania-note1"],
    );
    const body = firstGraphic(
      skin,
      [bodyLookup, `mania-note${suffix}l`, noteLookup, `mania-note${suffix}`, "mania-note1"],
    );
    const colorSource = body?.source ?? head?.source;
    const barColor =
      colorSource instanceof ImageBitmap ? averageColor(colorSource) : "rgba(255, 255, 255, 0.6)";
    const headHeight = MANIA_HEAD_HEIGHT;
    const headWidth = head !== undefined
      ? headHeight * (head.width / head.height)
      : headHeight * 2.4;

    out.push({
      start,
      end,
      kind: isHold ? "hold" : "circle",
      head: head ?? null,
      headOverlay: null,
      headOverlayYellow: null,
      headHeight,
      headWidth,
      fallback: "rect",
      comboNumber: combo,
      barColor,
      repeats: [],
    });
  }
  return out;
}

function resolveDigitSet(skin: SkinAssets, mode: BeatmapData["mode"]): DigitSet | null {
  const config: SkinConfig = skin.config;
  const preferred =
    mode === 0
      ? [config.hitCirclePrefix, "default", config.comboPrefix, config.scorePrefix]
      : mode === 2
        ? [config.comboPrefix, config.hitCirclePrefix, config.scorePrefix, "default"]
        : [config.comboPrefix, config.scorePrefix, config.hitCirclePrefix, "default"];

  for (const prefix of preferred) {
    if (!prefix) continue;
    const glyphs: LaneGraphic[] = [];
    let ok = true;
    for (let digit = 0; digit <= 9; digit += 1) {
      const lo = skin.images.get(`${prefix}-${digit}.png`);
      const hi = skin.images.get(`${prefix}-${digit}@2x.png`);
      const bitmap = lo ?? hi;
      if (bitmap === undefined) {
        ok = false;
        break;
      }
      glyphs.push({ source: bitmap, width: bitmap.width, height: bitmap.height });
    }
    if (ok) return { glyphs };
  }
  return null;
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, Math.min(w, h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawDigits(
  ctx: CanvasRenderingContext2D,
  digits: DigitSet | null,
  value: number,
  cx: number,
  cy: number,
  targetHeight: number,
  maxWidth: number,
): void {
  if (!Number.isFinite(value) || value <= 0) return;
  const text = String(Math.trunc(value));

  if (digits !== null) {
    const glyphs = [...text].map((ch) => digits.glyphs[Number(ch)]);
    if (glyphs.every((g) => g !== undefined)) {
      const resolved = glyphs as LaneGraphic[];
      let height = targetHeight;
      let totalWidth = 0;
      for (const glyph of resolved) {
        totalWidth += glyph.width * (height / glyph.height);
      }
      if (totalWidth > maxWidth) {
        const scale = maxWidth / totalWidth;
        height *= scale;
        totalWidth = maxWidth;
      }
      let x = cx - totalWidth / 2;
      const top = cy - height / 2;
      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.9)";
      ctx.shadowBlur = Math.max(1, height * 0.12);
      ctx.shadowOffsetY = 1;
      for (const glyph of resolved) {
        const w = glyph.width * (height / glyph.height);
        ctx.drawImage(glyph.source, x, top, w, height);
        x += w;
      }
      ctx.restore();
      return;
    }
  }

  // 皮肤没有可用数字贴图时回退到文字（仍然居中、自动缩到圈内）。
  let fontSize = Math.max(7, targetHeight * 0.85);
  const maxTextWidth = Math.max(1, maxWidth);
  ctx.save();
  ctx.font = `bold ${fontSize}px "Varela Round", "Noto Sans SC", sans-serif`;
  const measured = ctx.measureText(text).width;
  if (measured > maxTextWidth) {
    fontSize = Math.max(6, fontSize * (maxTextWidth / measured));
    ctx.font = `bold ${fontSize}px "Varela Round", "Noto Sans SC", sans-serif`;
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = Math.max(2, fontSize * 0.22);
  ctx.strokeStyle = "rgba(0, 0, 0, 0.82)";
  ctx.fillStyle = "#ffffff";
  ctx.strokeText(text, cx, cy);
  ctx.fillText(text, cx, cy);
  ctx.restore();
}

function drawHead(
  ctx: CanvasRenderingContext2D,
  obj: LaneObject,
  x: number,
  passed: boolean,
): void {
  const top = LANE_CENTER_Y - obj.headHeight / 2;
  if (obj.head !== null) {
    ctx.drawImage(obj.head.source, x - obj.headWidth / 2, top, obj.headWidth, obj.headHeight);
    if (obj.headOverlay !== null) {
      const overlay = passed
        ? (obj.headOverlayYellow ?? obj.headOverlay)
        : obj.headOverlay;
      ctx.drawImage(overlay.source, x - obj.headWidth / 2, top, obj.headWidth, obj.headHeight);
    }
  } else if (obj.fallback === "rect") {
    roundedRect(ctx, x - obj.headWidth / 2, top + 2, obj.headWidth, obj.headHeight - 4, 4);
    ctx.fillStyle = obj.barColor;
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(x, LANE_CENTER_Y, obj.headHeight / 2, 0, Math.PI * 2);
    ctx.fillStyle = obj.barColor;
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // 有 skin overlay 的物件直接换黄色外圈；没有 overlay 的（例如部分 spinner）
  // 用同色描边补一个外圈。
  if (passed && obj.headOverlayYellow === null) {
    ctx.save();
    ctx.strokeStyle = POST_HIT_RING_COLOR;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, LANE_CENTER_Y, obj.headHeight * 0.5 + 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawDigitsFor(ctx: CanvasRenderingContext2D, obj: LaneObject, x: number, digits: DigitSet | null, digitHeight: number): void {
  const maxWidth = Math.max(8, obj.headWidth - 8);
  drawDigits(
    ctx,
    digits,
    obj.comboNumber,
    x,
    LANE_CENTER_Y,
    digitHeight,
    maxWidth,
  );
}

/**
 * 打击瞬间直接到 1.5 倍，短暂停留后 ease-out 缩回 1.0。
 * 不从 1.0 涨上去，保证第一帧就是最大尺寸；只作用于 note 头部。
 */
function postHitPopScale(startTime: number, timeMs: number, amount: number): number {
  const elapsed = timeMs - startTime;
  if (elapsed < 0 || elapsed >= POST_HIT_POP_MS) return 1;
  if (elapsed <= POST_HIT_POP_HOLD_MS) return 1 + amount;
  const t = (elapsed - POST_HIT_POP_HOLD_MS) / (POST_HIT_POP_MS - POST_HIT_POP_HOLD_MS);
  return 1 + amount * (1 - t) ** 2;
}

function holdProgress(startTime: number, endTime: number, timeMs: number): number {
  if (timeMs <= startTime) return 0;
  if (timeMs >= endTime) return 1;
  return (timeMs - startTime) / (endTime - startTime);
}

function drawLongBar(
  ctx: CanvasRenderingContext2D,
  obj: LaneObject,
  headX: number,
  endX: number,
  timeMs: number,
): void {
  const trueBarStart = headX - obj.headWidth / 2;
  const trueBarEnd = endX + obj.headHeight / 2;
  const barStart = Math.max(trueBarStart, LANE_CONTENT_LEFT);
  const barEnd = Math.min(trueBarEnd, LANE_CONTENT_RIGHT);
  if (barEnd <= barStart) return;

  // 轨道和 note 一样高，平时 20% 不透明度。
  const barH = obj.headHeight;
  const y = LANE_CENTER_Y - barH / 2;
  const radius = Math.min(barH / 2, (barEnd - barStart) / 2);
  ctx.save();
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = obj.barColor;
  roundedRect(ctx, barStart, y, barEnd - barStart, barH, radius);
  ctx.fill();

  // 填充长度按 hold 实际进度推进；填充透明度 60%，轨道保持 20%。
  const progress = holdProgress(obj.start, obj.end, timeMs);
  const fillEnd = Math.min(trueBarEnd, trueBarStart + (trueBarEnd - trueBarStart) * progress);
  const fillStart = Math.max(trueBarStart, LANE_CONTENT_LEFT);
  const fillRight = Math.min(fillEnd, LANE_CONTENT_RIGHT);
  if (fillRight > fillStart) {
    ctx.globalAlpha = BAR_FILL_OPACITY;
    ctx.fillStyle = obj.barColor;
    const fillRadius = Math.min(barH / 2, (fillRight - fillStart) / 2);
    roundedRect(ctx, fillStart, y, fillRight - fillStart, barH, fillRadius);
    ctx.fill();
  }
  // 长条整体 2px 白色描边。
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  roundedRect(ctx, barStart, y, barEnd - barStart, barH, radius);
  ctx.stroke();
  ctx.restore();
}

function drawEndCircle(
  ctx: CanvasRenderingContext2D,
  obj: LaneObject,
  endX: number,
  timeMs: number,
): void {
  const radius = obj.headHeight / 2;
  if (endX + radius < LANE_CONTENT_LEFT || endX - radius > LANE_CONTENT_RIGHT) return;

  // 尾部圆圈平时不显示，只在结尾被打击时出现一次动画。
  const elapsed = timeMs - obj.end;
  if (elapsed < 0 || elapsed >= POST_HIT_POP_MS) return;
  const scale = postHitPopScale(obj.end, timeMs, END_CIRCLE_POP_SCALE);
  const flash = Math.max(0, postHitPopScale(obj.end, timeMs, 1) - 1);

  ctx.save();
  if (scale !== 1) {
    ctx.translate(endX, LANE_CENTER_Y);
    ctx.scale(scale, scale);
    ctx.translate(-endX, -LANE_CENTER_Y);
  }
  ctx.fillStyle = obj.barColor;
  ctx.beginPath();
  ctx.arc(endX, LANE_CENTER_Y, radius, 0, Math.PI * 2);
  ctx.fill();
  if (flash > 0) {
    ctx.globalAlpha = flash;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(endX, LANE_CENTER_Y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** slider 折返点标记：优先用 skin 的 reversearrow，缺失时画同形状箭头。 */
function drawRepeatMarker(
  ctx: CanvasRenderingContext2D,
  marker: LaneGraphic | null,
  x: number,
  fallbackColor: string,
): void {
  const size = REPEAT_MARKER_SIZE;
  if (marker !== null) {
    const width = size * (marker.width / marker.height);
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.8)";
    ctx.shadowBlur = 2;
    ctx.drawImage(
      marker.source,
      x - width / 2,
      LANE_CENTER_Y - size / 2,
      width,
      size,
    );
    ctx.restore();
    return;
  }

  const s = size * 0.42;
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.8)";
  ctx.shadowBlur = 2;
  ctx.beginPath();
  ctx.moveTo(x + s, LANE_CENTER_Y);
  ctx.lineTo(x - s * 0.45, LANE_CENTER_Y + s * 0.6);
  ctx.lineTo(x - s * 0.15, LANE_CENTER_Y);
  ctx.lineTo(x - s * 0.45, LANE_CENTER_Y - s * 0.6);
  ctx.closePath();
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = fallbackColor;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function lowerBoundStart(objects: readonly LaneObject[], target: number): number {
  let lo = 0;
  let hi = objects.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (objects[mid]!.start < target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function upperBoundStart(objects: readonly LaneObject[], target: number): number {
  let lo = 0;
  let hi = objects.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (objects[mid]!.start <= target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function lowerBoundBeat(lines: readonly BeatLine[], target: number): number {
  let lo = 0;
  let hi = lines.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (lines[mid]!.time < target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function upperBoundBeat(lines: readonly BeatLine[], target: number): number {
  let lo = 0;
  let hi = lines.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (lines[mid]!.time <= target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function drawLane(
  ctx: CanvasRenderingContext2D,
  timeMs: number,
  objects: readonly LaneObject[],
  beatLines: readonly BeatLine[],
  repeatArrow: LaneGraphic | null,
  maxDuration: number,
  digits: DigitSet | null,
  digitHeight: number,
  pinned: boolean,
): void {
  ctx.save();

  // 轨道底。
  roundedRect(ctx, LANE_X, LANE_Y, LANE_W, LANE_H, LANE_RADIUS);
  ctx.fillStyle = "rgba(8, 12, 20, 0.56)";
  ctx.fill();
  ctx.strokeStyle = pinned ? "rgba(92, 184, 165, 0.95)" : "rgba(255, 255, 255, 0.15)";
  ctx.lineWidth = pinned ? 2 : 1;
  ctx.stroke();

  // 内容先裁到轨道内，再裁到判定线右侧，保证圈不会越过左端判定线。
  ctx.save();
  roundedRect(ctx, LANE_X + 1, LANE_Y + 1, LANE_W - 2, LANE_H - 2, Math.max(0, LANE_RADIUS - 1));
  ctx.clip();
  ctx.beginPath();
  ctx.rect(
    LANE_CONTENT_LEFT,
    LANE_Y + LANE_CONTENT_INSET_Y,
    LANE_CONTENT_RIGHT - LANE_CONTENT_LEFT,
    LANE_H - LANE_CONTENT_INSET_Y * 2,
  );
  ctx.clip();

  // 长条尾端在左侧 1/4 过渡区时，头部时间可能已经早于「now - 最长时长」；
  // 把候选范围再往前扩一个过渡区，避免长条提前消失。
  const lo = lowerBoundStart(objects, timeMs - maxDuration - LANE_POST_HIT_MS - 1);
  const hi = upperBoundStart(objects, timeMs + LANE_LOOKAHEAD_MS + 1);
  const visibleStart = LANE_CONTENT_LEFT - 80;
  const visibleEnd = LANE_CONTENT_RIGHT + 80;

  // 1/4 拍线（小节第一拍加粗），放在物件下面。
  const beatLo = lowerBoundBeat(beatLines, timeMs - LANE_POST_HIT_MS - 1);
  const beatHi = upperBoundBeat(beatLines, timeMs + LANE_LOOKAHEAD_MS + 1);
  const beatTop = LANE_Y + LANE_CONTENT_INSET_Y + 2;
  const beatBottom = LANE_Y + LANE_H - LANE_CONTENT_INSET_Y - 2;
  for (let i = beatLo; i < beatHi; i += 1) {
    const line = beatLines[i]!;
    const x = LANE_TARGET_X + (line.time - timeMs) * LANE_PX_PER_MS;
    if (x < LANE_CONTENT_LEFT || x > LANE_CONTENT_RIGHT) continue;
    ctx.strokeStyle = line.major
      ? "rgba(255, 255, 255, 0.34)"
      : "rgba(255, 255, 255, 0.13)";
    ctx.lineWidth = line.major ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(x, beatTop);
    ctx.lineTo(x, beatBottom);
    ctx.stroke();
  }

  // 先画长条；长条在 heads 下面。
  for (let i = lo; i < hi; i += 1) {
    const obj = objects[i]!;
    const startX = LANE_TARGET_X + (obj.start - timeMs) * LANE_PX_PER_MS;
    const endX = LANE_TARGET_X + (obj.end - timeMs) * LANE_PX_PER_MS;
    if (!(obj.end > obj.start) || endX < visibleStart || startX > visibleEnd) continue;

    drawLongBar(ctx, obj, startX, endX, timeMs);
    for (const repeatTime of obj.repeats) {
      const x = LANE_TARGET_X + (repeatTime - timeMs) * LANE_PX_PER_MS;
      if (x < LANE_CONTENT_LEFT || x > LANE_CONTENT_RIGHT) continue;
      const markerPopScale = timeMs >= repeatTime
        ? postHitPopScale(repeatTime, timeMs, NOTE_POP_SCALE)
        : 1;
      ctx.save();
      if (markerPopScale !== 1) {
        ctx.translate(x, LANE_CENTER_Y);
        ctx.scale(markerPopScale, markerPopScale);
        ctx.translate(-x, -LANE_CENTER_Y);
      }
      drawRepeatMarker(ctx, repeatArrow, x, obj.barColor);
      ctx.restore();
    }
    drawEndCircle(ctx, obj, endX, timeMs);
  }

  // 再画 heads（后出现的先画，较早的压在上面，避免重叠时数字被吃掉）。
  for (let i = hi - 1; i >= lo; i -= 1) {
    const obj = objects[i]!;
    const startX = LANE_TARGET_X + (obj.start - timeMs) * LANE_PX_PER_MS;
    const half = obj.headWidth / 2;
    if (startX + half < LANE_CONTENT_LEFT - 2 || startX - half > LANE_CONTENT_RIGHT + 2) continue;
    if (obj.start > timeMs + LANE_LOOKAHEAD_MS) continue;
    if (obj.kind !== "spinner" && obj.start < timeMs - 1800) continue;
    if (obj.kind === "spinner" && obj.end < timeMs - 250) continue;
    const passed = timeMs >= obj.start;
    const popScale = passed ? postHitPopScale(obj.start, timeMs, NOTE_POP_SCALE) : 1;
    ctx.save();
    if (popScale !== 1) {
      ctx.translate(startX, LANE_CENTER_Y);
      ctx.scale(popScale, popScale);
      ctx.translate(-startX, -LANE_CENTER_Y);
    }
    drawHead(ctx, obj, startX, passed);
    drawDigitsFor(ctx, obj, startX, digits, digitHeight);
    ctx.restore();
  }

  ctx.restore();

  // 左侧退出线（note 到这里消失）和 1/4 处的打击线。
  const lineTop = LANE_Y + 8;
  const lineBottom = LANE_Y + LANE_H - 8;
  ctx.save();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.24)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(LANE_CONTENT_LEFT, lineTop);
  ctx.lineTo(LANE_CONTENT_LEFT, lineBottom);
  ctx.stroke();

  // 最近一次打击触发打击线 Y 轴 3 倍弹跳。
  const lastHitIndex = upperBoundStart(objects, timeMs) - 1;
  const lastHitStart = lastHitIndex >= 0 ? objects[lastHitIndex]!.start : null;
  const targetLinePop = lastHitStart === null
    ? 1
    : postHitPopScale(lastHitStart, timeMs, TARGET_LINE_POP_SCALE);
  if (targetLinePop !== 1) {
    ctx.translate(LANE_TARGET_X, LANE_CENTER_Y);
    ctx.scale(1, targetLinePop);
    ctx.translate(-LANE_TARGET_X, -LANE_CENTER_Y);
  }

  ctx.strokeStyle = "rgba(255, 255, 255, 0.6)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(LANE_TARGET_X, lineTop);
  ctx.lineTo(LANE_TARGET_X, lineBottom);
  ctx.stroke();
  // 线顶的小三角，强调这是判定端。
  ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
  ctx.beginPath();
  ctx.moveTo(LANE_TARGET_X - 4, lineTop - 4);
  ctx.lineTo(LANE_TARGET_X + 4, lineTop - 4);
  ctx.lineTo(LANE_TARGET_X, lineTop + 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

const INERT_LANE: MiniBeatLaneController = {
  draw: () => {},
  pointerMove: () => false,
  pointerLeave: () => false,
  pointerUp: () => ({ handled: false, changed: false }),
};

/**
 * 创建左上角迷你节拍轨道的 hudOverlay。
 * 悬停时围绕左上角放大到 160%；点击锁定/解除锁定。taiko 模式返回空实现。
 */
export function createMiniBeatLaneOverlay({
  beatmap,
  mode,
  skin,
  modDiff,
}: MiniBeatLaneInput): MiniBeatLaneController {
  if (mode === 1) return INERT_LANE;

  let objects: LaneObject[];
  if (mode === 3) objects = buildManiaLane(beatmap, skin, modDiff);
  else objects = buildStdOrCatchLane(beatmap, mode === 2 ? 2 : 0, skin);

  const maxDuration = objects.reduce((max, obj) => Math.max(max, obj.end - obj.start), 0);
  const endTime = objects.reduce((max, obj) => Math.max(max, obj.end), 0);
  const beatLines = buildBeatLines(beatmap, endTime);
  const repeatArrow = skinGraphic(skin, "reversearrow") ?? null;
  const digits = resolveDigitSet(skin, mode);
  const digitHeight = mode === 3 ? MANIA_DIGIT_HEIGHT : STD_DIGIT_HEIGHT;

  let pinned = false;
  let hovered = false;

  const insideLane = (x: number, y: number, scale: number): boolean =>
    x >= LANE_X &&
    x <= LANE_X + LANE_W * scale &&
    y >= LANE_Y &&
    y <= LANE_Y + LANE_H * scale;
  const currentScale = (): number =>
    pinned || hovered ? LANE_HOVER_SCALE : 1;

  // 缩放锚点固定在左上角：先平移左上角到原点、缩放，再平移回去。
  const draw = (ctx: CanvasRenderingContext2D, timeMs: number): void => {
    const scale = currentScale();
    if (scale === 1) {
      drawLane(
        ctx,
        timeMs,
        objects,
        beatLines,
        repeatArrow,
        maxDuration,
        digits,
        digitHeight,
        pinned,
      );
      return;
    }
    ctx.save();
    ctx.translate(LANE_X, LANE_Y);
    ctx.scale(scale, scale);
    ctx.translate(-LANE_X, -LANE_Y);
    drawLane(
      ctx,
      timeMs,
      objects,
      beatLines,
      repeatArrow,
      maxDuration,
      digits,
      digitHeight,
      pinned,
    );
    ctx.restore();
  };

  const pointerMove = (x: number, y: number): boolean => {
    if (pinned) {
      hovered = insideLane(x, y, LANE_HOVER_SCALE);
      return false;
    }
    const next = insideLane(x, y, hovered ? LANE_HOVER_SCALE : 1);
    if (next === hovered) return false;
    hovered = next;
    return true;
  };

  const pointerLeave = (): boolean => {
    const wasHovered = hovered;
    hovered = false;
    return !pinned && wasHovered;
  };

  const pointerUp = (
    x: number,
    y: number,
    touch: boolean,
  ): { handled: boolean; changed: boolean } => {
    const scale = currentScale();
    if (!insideLane(x, y, scale)) return { handled: false, changed: false };

    pinned = !pinned;
    if (touch) {
      hovered = false;
    } else if (pinned) {
      hovered = insideLane(x, y, LANE_HOVER_SCALE);
    } else {
      // 解除固定时，如果鼠标已经不在原尺寸轨道内，就直接缩回去。
      hovered = insideLane(x, y, 1);
    }
    return { handled: true, changed: true };
  };

  return { draw, pointerMove, pointerLeave, pointerUp };
}
