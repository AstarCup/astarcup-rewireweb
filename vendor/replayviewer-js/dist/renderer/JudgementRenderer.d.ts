import type { HitResult, SkinAssets } from '../types/index';
/**
 * Draw judgement popups (300/100/50/miss bursts) for every result whose animation window
 * contains `timeMs` (beatmap ms). In taiko mode `result.x/y` are already canvas coords
 * (popups pre-placed by the judgement pipeline); in std mode they are osu!pixels and are
 * converted here. `circleRadiusOsuPx` (std only) is the mod-adjusted osu!-pixel circle
 * radius used to size bursts at canonical legacy scale; omitted for taiko (fixed box).
 */
export declare function drawJudgements(ctx: CanvasRenderingContext2D, results: readonly HitResult[], timeMs: number, skin?: SkinAssets, mode?: 'std' | 'taiko', circleRadiusOsuPx?: number): void;
