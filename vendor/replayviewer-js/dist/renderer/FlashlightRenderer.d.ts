import type { BeatmapData, ReplayData, HitResult } from '../types/index';
import type { ModDifficulty } from '../utils/modDifficulty';
type Ease = 'linear' | 'outQuad';
interface Segment {
    tStart: number;
    tEnd: number;
    vStart: number;
    vEnd: number;
    ease: Ease;
}
interface SmoothedCursor {
    startTimeMs: number;
    stepMs: number;
    xs: Float32Array;
    ys: Float32Array;
}
/** Precomputed flashlight state: beam-size and slider-dim animation segments plus the
 * delay-smoothed cursor track. Built once in the {@link Flashlight} constructor. */
export interface FlashlightTimelines {
    sizeSegments: Segment[];
    dimSegments: Segment[];
    smoothed: SmoothedCursor;
}
/**
 * osu!std Flashlight-mod overlay, following stable/danser behaviour: a soft-edged beam
 * (radius in osu!pixels: 168 base, shrinking at 100/200 combo, widening during breaks and
 * the intro/outro) that trails the cursor with a 120 ms eased delay, plus extra dimming
 * while a slider is being tracked. Everything time-dependent is precomputed at construction;
 * `draw` is a cheap per-frame composite. `trackingIntervals` are (start, end) map-time ms
 * ranges during which the player tracked a slider.
 */
export declare class Flashlight {
    private readonly timelines;
    private readonly falloff;
    private readonly buffer;
    private readonly bctx;
    constructor(beatmap: BeatmapData, replay: ReplayData, modDiff: ModDifficulty, hitResults: readonly HitResult[], trackingIntervals: readonly {
        start: number;
        end: number;
    }[], qualityTotal?: number);
    /** Composite the darkness-with-beam overlay onto `ctx` (logical 1280×720 coords) for the
     * given beatmap time. Call after gameplay is drawn, before HUD layers. */
    draw(ctx: CanvasRenderingContext2D, timeMs: number): void;
}
export {};
