import type { BeatmapData, HitResult, LazerMod } from '../types/index';
import type { ModDifficulty } from './modDifficulty';
/** osu! rank grade. Silver variants (`SH`/`SSH`) are only emitted when HD or FL is active. */
export type Grade = 'SSH' | 'SS' | 'SH' | 'S' | 'A' | 'B' | 'C' | 'D';
/**
 * One score-timeline sample, emitted per scoring event and sorted by `time`
 * (beatmap ms). Consumers binary-search the frame array to display score /
 * combo / grade at any playback time; each frame carries the running totals
 * as of that event.
 */
export interface ScoreFrame {
    time: number;
    score: number;
    combo: number;
    maxCombo: number;
    grade: Grade;
}
/**
 * Stable ScoreV1 difficulty multiplier (integer 2–7) from raw beatmap stats
 * plus object density. Uses banker's rounding, matching osu!stable.
 */
export declare function computeDifficultyMultiplier(beatmap: BeatmapData): number;
/** Product of the stable per-mod score multipliers for a stable mod bitmask. */
export declare function computeModMultiplier(mods: number): number;
/**
 * Taiko Standardised/ScoreV2 mod multiplier from lazer acronym mods. Differs
 * from the V1 bitmask table only in DT/NC (rate-derived, 1.10 at 1.5×) and in
 * HD/HR/FL collapsing to 1.0 when the mod has customised settings.
 */
export declare function computeTaikoModMultiplierV2(lazerMods: readonly LazerMod[]): number;
/**
 * Build the osu!standard score/combo/grade timeline from judged hit results.
 * Dispatches to lazer standardised scoring for lazer replays, else stable
 * ScoreV1. Returned frames are sorted by time (beatmap ms), one per scoring event.
 */
export declare function computeScoreTimeline(results: readonly HitResult[], beatmap: BeatmapData, modDiff: ModDifficulty): ScoreFrame[];
