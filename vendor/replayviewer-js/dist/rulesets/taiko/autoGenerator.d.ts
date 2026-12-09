import type { BeatmapData } from '../../types/index';
import type { ModDifficulty } from '../../utils/modDifficulty';
import type { AutoFrame } from '../../utils/autoReplay';
/**
 * Generate a perfect ("Auto") taiko replay for `beatmap`: key-press frames that
 * score all-300s and clear every drum roll and swell under this library's judge.
 * `_modDiff` is kept for signature parity with the other rulesets' generators;
 * taiko conversion is mod-independent (raw difficulty — see convertBeatmapToTaiko),
 * so it's intentionally unused. Times are beatmap-clock milliseconds.
 */
export declare function generateTaikoAutoReplay(beatmap: BeatmapData, _modDiff: ModDifficulty): AutoFrame[];
