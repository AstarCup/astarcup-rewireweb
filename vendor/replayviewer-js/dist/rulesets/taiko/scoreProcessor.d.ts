import type { BeatmapData } from '../../types/index';
import type { ModDifficulty } from '../../utils/modDifficulty';
import type { ScoreFrame } from '../../utils/scoreProcessor';
import type { TaikoSession } from './types';
/**
 * Taiko `peppyStars + 1` for ScoreV1's combo bonus formula.
 *
 * raw = ((HP+OD+CS+density)/38f × 5f) in f32; peppyStars = round-to-even(raw);
 * +1 then clamp to [2, 7]. Note: taiko's `peppyStars + 1` is one higher than
 * std's diff multiplier at the same raw value — std uses Math.Round(raw)
 * directly. HR/EZ do NOT modify peppyStars (it reads the raw beatmap values).
 */
export interface PeppyStarsBreakdown {
    hp: number;
    od: number;
    cs: number;
    objectCount: number;
    drainSec: number;
    density: number;
    sum: number;
    raw: number;
    peppyStars: number;
    peppyStarsPlusOne: number;
}
/** Compute the ScoreV1 difficulty-multiplier breakdown for `beatmap` (see {@link PeppyStarsBreakdown}). */
export declare function taikoPeppyStarsBreakdown(beatmap: BeatmapData): PeppyStarsBreakdown;
/** ScoreV1 per-map score multiplier: 16 × clamped (peppyStars + 1). */
export declare function taikoScoreMultiplier(beatmap: BeatmapData): number;
/**
 * Build the stable (ScoreV1) score/combo/grade timeline from the session's
 * judged results, one frame per scoring event, sorted by time. Kiai applies
 * stable's `(int)(x * 1.2f)` (f32 multiply, truncate); strong hits double both
 * the base and combo-bonus portions.
 */
export declare function computeTaikoScoreV1Timeline(session: TaikoSession, modDiff: ModDifficulty): ScoreFrame[];
/**
 * Build the lazer (Standardised/ScoreV2) score/combo/grade timeline from the
 * session's judged results, sorted by time. See the formula block above; the
 * SmallBonus 10 / LargeBonus 50 (× strongScaleValue 7 for strong hits) values
 * come from lazer's taiko Judgement classes.
 */
export declare function computeTaikoScoreV2Timeline(session: TaikoSession, modDiff: ModDifficulty): ScoreFrame[];
