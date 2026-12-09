import type { ReplayData, SkinAssets } from '../types/index';
/**
 * Draw the replay cursor (interpolated between replay frames) and its trail at `timeMs`
 * (beatmap ms). Uses the skin's cursor/cursormiddle/cursortrail sprites at osu!'s
 * screen-scale sizing; falls back to primitive circles only when no skin is supplied.
 * `ctx` is in logical 1280×720 coords; replay frames are osu!pixels.
 */
export declare function drawCursor(ctx: CanvasRenderingContext2D, replay: ReplayData, timeMs: number, skin?: SkinAssets): void;
