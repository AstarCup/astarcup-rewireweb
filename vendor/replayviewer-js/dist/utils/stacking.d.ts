import type { BeatmapData } from '../types/index.js';
import type { ModDifficulty } from './modDifficulty.js';
/**
 * Compute and mutate `stackHeight` on every circle/slider in place (spinners
 * untouched). 0 = base position; N shifts the note by -N*radius/10 on both
 * axes, with earlier notes in a stack getting higher values. Uses the time
 * threshold `preemptMs * stackLeniency` and dispatches on `formatVersion < 6`
 * to osu!'s old stacking algorithm. Call once after parsing, before judging
 * or rendering.
 */
export declare function applyStacking(beatmap: BeatmapData, modDiff: ModDifficulty): void;
