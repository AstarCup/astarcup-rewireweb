import type { BeatmapData, HitResult, SkinAssets } from '../types/index';
import type { ModDifficulty } from '../utils/modDifficulty';
import { type SpinnerAngleData } from '../utils/hitJudge';
/**
 * True when a bitmap is a 1×1 placeholder or fully transparent (alpha ≤ 64 everywhere,
 * sampled at 32×32). Used to detect instafade skins and skin-author sprite suppression.
 * First call per bitmap pays a synchronous canvas readback; results are cached.
 */
export declare function isBlankImage(bitmap: ImageBitmap): boolean;
/**
 * Pre-populate the per-bitmap caches (`hitCircleRatio` / `isBlankImage`) so the
 * first render after a skin switch doesn't pay the GPU→CPU readback stall.
 * Safe to call multiple times — each underlying cache is a no-op on hit.
 *
 * Each warm is a synchronous OffscreenCanvas draw + getImageData readback, so only
 * the sprites the two functions are actually queried with get warmed:
 * - isBlankImage: hitcircle/hitcircleoverlay, sliderstartcircle(+overlay),
 *   pippidon* stubs, and combo digits.
 * - hitCircleRatio: the `hitCirclePrefix` combo digits (instafade sizing).
 */
export declare function warmSkinCaches(skin: SkinAssets): void;
/**
 * Draw all osu!std hit objects (circles, sliders, spinners) visible at `timeMs` (beatmap ms),
 * including approach circles, combo numbers, slider bodies/balls/repeat arrows, hit explosions,
 * and HD fade behaviour. `ctx` is in logical 1280×720 coords; positions are converted from
 * osu!pixels internally. `hitResults` gates hit-explosion vs miss-fade; `spinnerAngles`
 * supplies per-spinner rotation state; `qualityTotal` is the backing-store supersample factor
 * used to rasterize cached slider bodies at full density.
 */
export declare function drawHitObjects(ctx: CanvasRenderingContext2D, beatmap: BeatmapData, skin: SkinAssets, timeMs: number, hitResults: readonly HitResult[] | undefined, spinnerAngles: Map<number, SpinnerAngleData> | undefined, modDiff: ModDifficulty, qualityTotal?: number): void;
