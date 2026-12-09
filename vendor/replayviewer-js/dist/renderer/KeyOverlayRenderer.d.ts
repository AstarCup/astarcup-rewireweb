import type { ReplayData, SkinAssets } from '../types/index';
/**
 * Draw the std key overlay (right edge): K1/K2/M1/M2 press state, press animation, and
 * cumulative press counts, read from the per-frame replay button bitmask. Per-replay
 * timelines are built lazily on first call and cached. `ctx` is in logical 1280×720 coords.
 */
export declare function drawKeyOverlay(ctx: CanvasRenderingContext2D, replay: ReplayData, timeMs: number, skin?: SkinAssets): void;
type CatchPathFrame = {
    readonly time: number;
    readonly x: number;
    readonly dash: boolean;
};
/**
 * Draw the catch key overlay (right edge): Left / Right / Dash, driven by the decoded
 * catcher path rather than the replay button bitmask (see the section note above).
 * `path` frames are (time ms, catcher x, dash flag); `ctx` is in logical 1280×720 coords.
 */
export declare function drawCatchKeyOverlay(ctx: CanvasRenderingContext2D, path: readonly CatchPathFrame[], timeMs: number, skin?: SkinAssets): void;
export {};
