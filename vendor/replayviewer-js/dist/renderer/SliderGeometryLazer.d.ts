import type { BeatmapData, Slider } from '../types/index';
type Point = {
    x: number;
    y: number;
};
/**
 * Lazer-model slider path sampling. Lazer's "more detail for circular arcs" refinement is
 * a no-op under JS float64 (sampling is already pixel-accurate), so this delegates to the
 * stable sampler; the entry point exists so callers can pick the model explicitly.
 */
export declare function sampleSliderLazer(slider: Slider): Point[];
/**
 * Lazer-model slider tick times (ms): distance-based iteration with d ≤ length per span,
 * where a 1ms epsilon on the span end avoids ticks landing on the tail boundary.
 */
export declare function sliderTickTimesLazer(beatmap: BeatmapData, slider: Slider, slideDur: number): number[];
/**
 * Lazer-model slider-ball position at `timeMs`: repeats are handled by mirroring the
 * progress fraction on odd spans at sample time (per danser's PositionAtLazer,
 * math.Mod(progress, 2)) rather than by reversing the generated path.
 */
export declare function sliderBallPosLazer(path: Point[], timeMs: number, sliderStartTime: number, slideDur: number, slides: number): Point;
export {};
