import type { BeatmapData, SkinAssets } from '../../types/index';
import type { TaikoSession } from './types';
import type { ModDifficulty } from '../../utils/modDifficulty';
import type { RenderOptions } from '../../renderer/Renderer';
/** Canvas x of the hit-target centre (1280×720 logical px); judgements/explosions anchor here. */
export declare const HIT_TARGET_CANVAS_X: number;
/** Canvas y of the lane centre (1280×720 logical px). */
export declare const HIT_TARGET_CANVAS_Y: number;
/**
 * Scroll velocity (logical px per ms) for an object starting at `time`, from
 * the beatmap's active timing point. `smFactor` is the HR/EZ scroll scaling
 * from {@link taikoScrollMultiplier}; `isConstantSpeed` ignores inherited SV
 * (the ConstantSpeed mod's behaviour).
 */
export declare function scrollVelocityAt(beatmap: BeatmapData, time: number, isConstantSpeed: boolean, smFactor?: number): number;
/**
 * HR/EZ scroll-speed factor applied post-conversion (TaikoModHardRock scales
 * scrolling, not rhythm). The extra 4/3 is lazer's 16:9-playfield constant,
 * which matches our fixed canvas aspect.
 */
export declare function taikoScrollMultiplier(modDiff: ModDifficulty): number;
/** Scrollable lane width (hit target → right edge, logical px); a note's on-screen lifetime is LANE_WIDTH_PX / velocity. */
export declare const LANE_WIDTH_PX: number;
/**
 * Bar-line times (ms): one line per measure (meter × beatLength) from each
 * uninherited timing point until the next, extending 5 s past the last object.
 * Times within 1e-3 ms of a whole millisecond are snapped to it (as osu! does):
 * accumulated float error would otherwise leave a bar a hair *before* a green
 * line placed on that downbeat, giving the line the pre-change scroll velocity.
 * Pre-computed once per session; render walks a binary-searched slice.
 */
export declare function computeBarLineTimes(beatmap: BeatmapData): number[];
/**
 * True when the skin ships taiko-hit300 in any variant, i.e. it uses hit-target
 * explosions. Callers use this to suppress the floating judgement popup — a
 * skin gets one style or the other, never both.
 */
export declare function hasTaikoExplosion(skin: SkinAssets | undefined): boolean;
/**
 * Per-frame entry point: draws the whole taiko playfield for `timeMs` onto the
 * 1280×720 logical canvas, reading (never mutating) the prebuilt session.
 * Order: background → kiai glow → hit target → explosions
 * → [lane clip] bar lines + objects → flying-hits → drum → swells → mascot → FL.
 */
export declare function drawTaikoPlayfield(ctx: CanvasRenderingContext2D, session: TaikoSession, timeMs: number, options: RenderOptions): void;
