import type { BeatmapData } from '../../types/index';
import type { ModDifficulty } from '../../utils/modDifficulty';
import type { AutoFrame } from '../../utils/autoReplay';
/**
 * Generate perfect-play replay frames for a native mania beatmap (the Auto mod).
 * Each frame's `x` carries the cumulative held-column bitmask at that time (ms);
 * `y`/`keys` are unused in mania. Feeding the result through the normal input
 * decoder + judge yields all-Perfect results.
 */
export declare function generateManiaAutoReplay(beatmap: BeatmapData, modDiff: ModDifficulty): AutoFrame[];
