import type { BeatmapData, SkinAssets } from '../types/index';
import type { ModDifficulty } from '../utils/modDifficulty';
/**
 * Draw followpoint trails between consecutive std hit objects at `timeMs` (beatmap ms).
 * Ported from danser: dots fade in/out along prev→next with a cascading wave; danser's
 * slide/scale animations are omitted. Trails are skipped across spinners, new combos,
 * and gaps shorter than 1.5 dot-spacings. `ctx` is in logical 1280×720 coords.
 */
export declare function drawFollowpoints(ctx: CanvasRenderingContext2D, beatmap: BeatmapData, skin: SkinAssets, timeMs: number, modDiff: ModDifficulty): void;
