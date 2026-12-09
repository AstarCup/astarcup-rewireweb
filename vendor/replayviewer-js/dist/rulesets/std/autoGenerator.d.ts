import type { BeatmapData } from '../../types/index';
import type { ModDifficulty } from '../../utils/modDifficulty';
import type { AutoFrame } from '../../utils/autoReplay';
/**
 * Generate a perfect ("Auto") osu!standard replay for `beatmap`: a 60 fps cursor
 * track in osu!pixels whose presses score all-300s under this library's judge.
 * `modDiff` supplies the mod-adjusted radius/preempt and the HR flip; times are
 * beatmap-clock milliseconds.
 */
export declare function generateStdAutoReplay(beatmap: BeatmapData, modDiff: ModDifficulty): AutoFrame[];
