import type { BeatmapData, Slider } from '../types/index';
type Point = {
    x: number;
    y: number;
};
/**
 * Sample a slider's curve into a dense, arc-length-parametrized polyline in osu!pixels
 * (~1 point per pixel of length). Memoized per Slider object (WeakMap) — Bézier
 * resampling is milliseconds-expensive on Firefox's software canvas path.
 */
export declare function sampleSlider(slider: Slider): Point[];
/** Pre-sample every slider path in the beatmap so the first rendered frame doesn't pay
 * Bézier-sampling stalls on long maps (Firefox is ms-per-sample). Safe to call repeatedly. */
export declare function warmSliderPaths(beatmap: BeatmapData): void;
/** Sample a linear ('L') slider path: evenly spaced points along the control polyline,
 * clamped/extended to the .osu-declared `length` (osu!pixels). */
export declare function sampleLinear(points: Point[], length: number): Point[];
/** Sample a Bézier ('B'/'C') slider path. Piecewise: repeated control points (red anchors)
 * split the curve into independent Bézier sub-segments; the dense result is re-sampled to
 * even arc-length spacing over `length` osu!pixels. */
export declare function sampleBezier(points: Point[], length: number): Point[];
/** Sample a perfect-circle ('P') slider path: the arc through 3 control points, swept for
 * `length` osu!pixels. Falls back to linear for collinear points and to Bézier when not
 * exactly 3 control points (matching osu!). */
export declare function samplePerfectCircle(points: Point[], length: number): Point[];
export {};
