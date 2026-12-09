import type { BeatmapData } from '../../types/index';
import type { ModDifficulty } from '../../utils/modDifficulty';
import type { CatchObject } from './types';
/**
 * LegacyRulesetExtensions.CalculateScaleFromCircleSize(cs, applyFudge: false) for catch.
 * DifficultyRange(cs, -1, 0, 1) == (cs - 5) / 5; no 1.00041 fudge allowance.
 * Fruit/droplet sprite scale; also feeds the catcher width / hyperdash pass.
 */
export declare function calculateScaleFromCircleSize(cs: number): number;
/**
 * Catcher.CalculateCatchWidth(difficulty) = BASE_SIZE · |scaleX| · ALLOWED_CATCH_RANGE,
 * scaleX = CalculateScaleFromCircleSize(cs) · 2 (the catcher doubles the fruit scale).
 * The catch range (osu-px) both the hyperdash pass and the judgement overlap test read.
 */
export declare function calculateCatchWidth(cs: number): number;
/**
 * Convert a parsed beatmap (native mode-2 or std→catch) into the flat palpable object list,
 * in generation order: top-level beatmap order, nested objects in the order the lazer
 * generators emit them. That order is load-bearing — `applyPositionOffsets` must walk it to
 * keep its RNG draws aligned with lazer. xOffset is 0 for every object here; run
 * `applyPositionOffsets` afterwards to fill positions and hyperdash flags. `modDiff.cs`
 * supplies the (mod-adjusted) circle size that fixes every object's scale.
 */
export declare function convertBeatmapToCatch(beatmap: BeatmapData, modDiff: ModDifficulty): CatchObject[];
