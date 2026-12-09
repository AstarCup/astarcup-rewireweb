import type { BeatmapData } from '../../types/index';
/**
 * Precomputed Sequential-scroll control-point table (parallel arrays). Maps
 * beatmap time ↔ cumulative scroll position via scrollRawAt / scrollTimeAtRaw;
 * independent of the user's scroll-speed setting (which only scales positions).
 */
export interface ManiaScroll {
    /** Control-point times, ascending, deduped (last wins per time). length ≥ 1. */
    readonly times: readonly number[];
    /** Per-segment scroll multiplier (> 0). Same length as `times`. */
    readonly multipliers: readonly number[];
    /**
     * timeRange-independent cumulative position. cumRaw[0] = 0;
     * cumRaw[i] = cumRaw[i-1] + (times[i] - times[i-1]) · multipliers[i-1].
     * Monotonically increasing (multipliers > 0).
     */
    readonly cumRaw: readonly number[];
}
/**
 * Build the Sequential-scroll control-point table for a mania beatmap. Walks all
 * timing points in time order, tracking the current red-line beat length (BPM)
 * and the current green-line scroll speed (reset to 1 at each red line), and
 * emits {time, multiplier} at each. Independent of the user scroll-speed slider.
 */
export declare function buildManiaScroll(beatmap: BeatmapData): ManiaScroll;
/** Cumulative (timeRange-independent) scroll position at beatmap time `t`. Monotonic in `t`. */
export declare function scrollRawAt(scroll: ManiaScroll, t: number): number;
/** Inverse of scrollRawAt: the beatmap time whose cumulative position is `raw`. */
export declare function scrollTimeAtRaw(scroll: ManiaScroll, raw: number): number;
