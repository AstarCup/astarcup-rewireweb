/**
 * osu!taiko Flashlight overlay, following lazer's TaikoModFlashlight: a fixed
 * circle centred on the hit target whose size shrinks at combo tiers 100/200
 * and expands during breaks (800 ms tweens).
 *
 * Compositing note: a single source-over radial gradient (transparent at
 * center → smoothstep band → opaque black at outerR) over the already-drawn
 * gameplay. Beyond outerR the canvas spec extends with the offset-1 color
 * (opaque black), so one fillRect both reveals the hole and darkens the
 * corners. A destination-out approach would mark pixels transparent rather
 * than reveal underlying gameplay, so it can't work on the main canvas.
 */
import type { BeatmapData } from '../../types/index';
import type { ComboFrame } from '../../renderer/HUDRenderer';
/**
 * Precomputed taiko flashlight. The constructor builds a piecewise-linear size
 * timeline from combo-tier crossings and break periods; `draw` evaluates it at
 * `timeMs` and paints the darken-with-reveal gradient over the finished frame.
 */
export declare class TaikoFlashlight {
    private readonly sizeSegments;
    private readonly initialSize;
    constructor(beatmap: BeatmapData, comboFrames: readonly ComboFrame[]);
    draw(ctx: CanvasRenderingContext2D, timeMs: number): void;
}
