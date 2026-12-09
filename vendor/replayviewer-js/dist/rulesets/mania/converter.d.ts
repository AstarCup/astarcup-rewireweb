import type { BeatmapData } from '../../types/index';
import type { ModDifficulty } from '../../utils/modDifficulty';
import type { ManiaHitObject, ManiaBarLine, ManiaStage } from './types';
/**
 * Convert a native mania beatmap into column-indexed objects. Column count is
 * round(CS) clamped ≥ 1; each object's x is mapped to a 0-based column via
 * `floor(x * totalColumns / 512)`. Applies the Mirror mod's column flip when
 * `modDiff.isMirror` is set. Returns a single stage plus all objects sorted by
 * start time (ties by column); the caller owns the returned arrays.
 */
export declare function convertBeatmapToMania(beatmap: BeatmapData, modDiff?: ModDifficulty): {
    stages: ManiaStage[];
    totalColumns: number;
    objects: ManiaHitObject[];
};
/**
 * Generate mania bar lines: one per beat, with `major` set on each measure
 * downbeat (every `meter` beats from the timing point's own start). Mirrors
 * osu.Game/Rulesets/Objects/BarLineGenerator.cs — the shared generator that
 * DrawableManiaRuleset feeds into the playfield. Cap at MAX_BAR_LINES to
 * protect against pathological timing point data.
 */
export declare function computeManiaBarLines(beatmap: BeatmapData): ManiaBarLine[];
