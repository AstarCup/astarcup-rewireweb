import type { BeatmapData, ReplayData, HitResult, Slider } from '../types/index';
import type { ModDifficulty } from './modDifficulty';
/**
 * Per-spinner rotation timeline, one entry per input sample, sorted by time
 * (beatmap ms). Produced by `computeHitResults`; sampled via `getSpinnerStateAt`.
 */
export interface SpinnerAngleData {
    times: number[];
    cumAngles: number[];
    absAngles: number[];
    bonusTimes: number[];
}
/**
 * Sample a spinner's rotation state at `timeMs` (beatmap ms) by binary search:
 * signed visual angle plus reversal-immune total angle, both in radians.
 */
export declare function getSpinnerStateAt(data: SpinnerAngleData, timeMs: number): {
    cumAngle: number;
    absAngle: number;
};
/**
 * Stable spinner requirement, counted in HALF-spins.
 * SpinnerRatio = DifficultyRate(od, 3, 5, 7.5) is half-spins/sec (not full
 * rotations), matching stable's scoringRotationCount. A requirement of 0 is the
 * fast path that hands out an instant 300 on degenerate/very-short spinners.
 */
export declare function stableSpinnerRequirementHalfSpins(od: number, durationMs: number): number;
/**
 * Lazer spinner requirement, counted in FULL spins.
 * MinRPS = DifficultyRange(od, 90, 150, 225)/60 = 1.5/2.5/3.75 spins/s at
 * OD 0/5/10. The +1e-4 nudge guards against rates that land just under an
 * integer in f64.
 */
export declare function lazerSpinnerRequirementFullSpins(od: number, durationMs: number): number;
/**
 * Lazer Spinner.cs MaximumBonusSpins: floor(maxRps·secs + 1e-4) − SpinsRequired −
 * bonus_spins_gap(2), floored at 0. maxRps = DifficultyRange(OD, COMPLETE_RPM_RANGE
 * = 250/380/430)/60. Caps how many LargeBonus (1000-popup) ticks a spinner can yield.
 */
export declare function lazerSpinnerMaxBonusSpins(od: number, durationMs: number): number;
/**
 * Spinner completion fraction (0..1) for `totalRad` of reversal-immune rotation.
 * Uses the same requirement thresholds as the final judgement so a progress
 * display flips exactly at the first-clear-tier instant.
 */
export declare function spinnerProgress(od: number, durationMs: number, totalRad: number, isLazer: boolean): number;
/**
 * Stable-style slider tick times (beatmap ms), spaced `beatLength / sliderTickRate`
 * within each slide, excluding a 1 ms guard before each slide end. Lazer replays
 * use the distance-based `sliderTickTimesLazer` instead.
 */
export declare function sliderTickTimes(beatmap: BeatmapData, slider: Slider, slideDur: number): number[];
interface HitResultsOutput {
    results: HitResult[];
    spinnerAngles: Map<number, SpinnerAngleData>;
    /**
     * Time intervals (beatmap ms) during which the player is actively tracking a slider —
     * computed from the same hysteresis walk used for tick/repeat/tail judgement.
     * Used by the flashlight renderer to dim the lit area during slider tracking.
     * Sorted by `start`; intervals do not overlap (each slider closes before the next begins).
     */
    trackingIntervals: {
        start: number;
        end: number;
    }[];
}
/**
 * Judge an osu!standard replay: re-simulates osu!'s per-press hit logic (press
 * consumption, notelock, slider tracking, spinner rotation) over the raw input
 * frames and returns one `HitResult` stream plus spinner timelines and slider
 * tracking intervals, all in beatmap ms. Stable vs lazer semantics are selected
 * from `modDiff` (isLazer + CL sub-flags).
 *
 * An on-circle press ≥ w50 from the start time (but within ±400 ms) resolves as
 * a Miss at press time, freeing notelock — matching stable.
 */
export declare function computeHitResults(beatmap: BeatmapData, replay: ReplayData, modDiff: ModDifficulty): HitResultsOutput;
export {};
