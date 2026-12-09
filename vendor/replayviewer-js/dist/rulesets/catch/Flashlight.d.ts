/**
 * osu!catch Flashlight overlay (CatchModFlashlight).
 *
 * The flashlight follows the CATCHER (not a cursor): each frame lazer sets
 * `FlashlightPosition = Catcher.DrawPosition`, with NO follow-delay smoothing (unlike std's
 * 120 ms cursor lerp). We mirror that — the caller passes the catcher's current screen position.
 *
 * Constants verified against ppy/osu master: `DefaultFlashlightSize = 203.125`,
 * `FlashlightSmoothness = 1.4`, break ×2.5, combo scale 1.0 / 0.885 / 0.770 at 0 / 100 / 200
 * combo (gentler than the std base 0.8125 / 0.625). The lazer draw node multiplies the size by
 * the playfield draw scale (`flashlightSize = FlashlightSize * playfieldScale`), so the 203.125
 * is in osu-px — we convert to screen px with the catch playfield scale `S` (passed in), exactly
 * as std uses 168 osu-px × its ~1.4 scale.
 *
 * Compositing (same approach as the taiko FL): a single source-over radial gradient
 * (transparent at centre → smoothstep band → opaque black at outerR) filled over the whole
 * canvas. Beyond outerR the gradient extends with the last stop (opaque black), so one
 * fillRect both reveals the hole and darkens the rest. (destination-out would erase gameplay
 * pixels rather than reveal underlying content, so it can't run on the main canvas.)
 */
import type { BeatmapData } from '../../types/index';
import type { ComboFrame } from '../../renderer/HUDRenderer';
/**
 * Precomputed catch flashlight: builds the size timeline (combo tiers + breaks) once from
 * the beatmap and combo frames, then `draw` renders the catcher-centred reveal each frame.
 */
export declare class CatchFlashlight {
    private readonly scale;
    private readonly sizeSegments;
    private readonly initialSize;
    constructor(beatmap: BeatmapData, comboFrames: readonly ComboFrame[], scale: number);
    draw(ctx: CanvasRenderingContext2D, timeMs: number, cx: number, cy: number): void;
}
