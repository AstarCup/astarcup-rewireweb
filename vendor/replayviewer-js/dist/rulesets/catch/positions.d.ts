import type { BeatmapData } from '../../types/index';
import type { ModDifficulty } from '../../utils/modDifficulty';
import type { CatchObject } from './types';
/**
 * Run the full position pass over the flat palpable list produced by `convertBeatmapToCatch`
 * (mutates `xOffset`, `effectiveX`, `hyperDash`, `distanceToHyperDash`, `hyperDashTargetX`
 * in place; all X values are osu-px on the 0..512 playfield). Ports lazer's
 * `CatchBeatmapProcessor` byte-exactly, including its shared `LegacyRandom(1337)` draw
 * order. Must run AFTER conversion and BEFORE judgement, with `objects` still in generation
 * order. `beatmap` is needed to dispatch on each source object's top-level type and to read
 * a slider's final control point (the JuiceStream `lastPosition` HardRock seed); `modDiff`
 * supplies the HR/Mirror flags and the circle size for the hyperdash pass.
 */
export declare function applyPositionOffsets(objects: CatchObject[], beatmap: BeatmapData, modDiff: ModDifficulty): void;
