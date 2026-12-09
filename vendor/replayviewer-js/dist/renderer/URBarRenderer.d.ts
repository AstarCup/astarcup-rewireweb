import type { BeatmapData, HitResult } from '../types/index';
import type { ModDifficulty } from '../utils/modDifficulty';
import type { TaikoHitObject } from '../rulesets/taiko/types';
import type { ManiaHitObject } from '../rulesets/mania/types';
/** One tick on the hit-error bar. `errorPx` is the signed hit error pre-converted to
 * bar pixels (errorMs × 0.8); `time` is when the hit landed (beatmap ms). */
export interface URHit {
    time: number;
    errorPx: number;
    color: string;
    emaPx: number;
    triangleStartPx: number;
}
/**
 * One colored hit-window band. Zones are drawn inner→outer; each fills
 * [prevWindow, window] on both sides of centre. std/taiko supply three
 * (300/100/50 · great/ok/miss); mania supplies five.
 */
export interface URZone {
    color: string;
    window: number;
}
/** Precomputed hit-error-bar data: all ticks plus the ruleset's window zones.
 * Built once per session and consumed by {@link drawURBar} every frame. */
export interface URTimeline {
    hits: URHit[];
    zones: URZone[];
}
/** Build the osu!std hit-error timeline: per-circle/slider-head press offsets colored by
 * the mod-adjusted 300/100/50 windows. Spinners and slider sub-results are excluded. */
export declare function computeURTimeline(results: readonly HitResult[], beatmap: BeatmapData, modDiff: ModDifficulty): URTimeline;
/**
 * Build the taiko hit-error timeline. `objectIndex` points into source beatmap.hitObjects
 * (not the converted taiko array); a single slider converts to multiple hits sharing the
 * index. Walks both arrays in lockstep — the taiko judgement pass emits exactly one
 * non-comboIgnore result per kind:'hit' object.
 */
export declare function computeTaikoURTimeline(objects: readonly TaikoHitObject[], results: readonly HitResult[], modDiff: ModDifficulty): URTimeline;
/**
 * Build the mania hit-error timeline. Tap notes + HoldNote heads contribute their press
 * offset; tails contribute the release offset divided by 1.5 (RELEASE_LENIENCE), matching
 * lazer's AffectsUnstableRate (IsHit only) + the tail window leniency. Bodies have no
 * timing. `objectIndex` is a mania sourceIndex (holds live past beatmap.hitObjects.length),
 * so target times come from `objects`.
 */
export declare function computeManiaURTimeline(objects: readonly ManiaHitObject[], results: readonly HitResult[], modDiff: ModDifficulty): URTimeline;
/**
 * Draw the hit-error bar (bottom-centre): colored window zones, fading tick per hit,
 * and an eased triangle tracking the error EMA. The whole widget holds for 4 s after
 * the last hit then fades out. `ctx` is in logical 1280×720 coords.
 */
export declare function drawURBar(ctx: CanvasRenderingContext2D, timeline: URTimeline, timeMs: number): void;
