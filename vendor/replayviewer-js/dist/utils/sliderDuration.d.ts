import type { BeatmapData, Slider } from '../types/index.js';
/**
 * Duration of ONE slide of a slider in beatmap ms:
 * `length / (100 * sliderMultiplier * SV / baseBeatLength)`, using the timing
 * point active at the slider's start. Total active duration = this × `slides`.
 */
export declare function slideDurationMs(beatmap: BeatmapData, slider: Slider): number;
