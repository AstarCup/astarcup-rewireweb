import type { ReplayData } from '../../types/index';
/** One decoded catcher sample: absolute time (ms), raw catcher X, dash flag. */
export interface CatcherFrame {
    /** Absolute time (ms) — cumulative timeDelta, negative lead-in included. */
    readonly time: number;
    /** Catcher osu!px on the CatchPlayfield 0..512 domain, NO scaling — raw legacy
     *  MouseX, left unclamped here (sampleCatcherX clamps after interpolation). */
    readonly x: number;
    /** Dash bit = ReplayButtonState.Left1. Decorative for catch (trail/speed),
     *  never part of the catch test. */
    readonly dash: boolean;
}
/**
 * Decode .osr frames into the catcher path. The catcher X is the raw legacy MouseX on the
 * 0..512 playfield domain with NO scaling; MouseY is unused (catch is 1-D).
 *
 * Cumulative time accumulates every timeDelta including the negative lead-in (lazer encodes
 * audio lead-in as a negative first delta; dropping it would shift the whole timeline
 * forward). ReplayParser already strips the `-12345` RNG-seed sentinel and never applies the
 * osu! M1/M2→K1/K2 remap to catch, so the dash bit (bit 0) is intact.
 *
 * Stable seeds two lead-in placeholder frames at (256, -500); lazer's LegacyScoreDecoder
 * strips them *after* baking in their time delta. We mirror that: accumulate their
 * timeDelta, but emit no path point, so the catcher doesn't ramp from centre at the very
 * start. The -500 Y sentinel is the match (catch's 256 X is a legitimate centre position).
 *
 * Dash uses strict equality `== Left1`: any other/extra bits ⇒ not dashing.
 * (CatchReplayFrame compares the whole ButtonState, not just bit 0; the two agree for real
 * catch frames, which only ever carry bit 0.)
 */
export declare function catchFrames(replay: ReplayData): CatcherFrame[];
/**
 * Catcher X at `time`: linear interpolation of the raw frame X by time, clamped to [0,512]
 * AFTER interpolation, holding constant outside the frame range (no extrapolation).
 */
export declare function sampleCatcherX(path: readonly CatcherFrame[], time: number): number;
