import type { BeatmapData, ReplayData, HitResult } from '../../types/index';
import type { ModDifficulty } from '../../utils/modDifficulty';
import type { ScoreFrame } from '../../utils/scoreProcessor';
import type { AccFrame } from '../../renderer/HUDRenderer';
import type { CatchObject } from './types';
/**
 * Running catch accuracy after each judged object. Catch weights every fruit/droplet/tiny
 * equally (caught ⇒ 300/300, missed ⇒ 0/300) → caught / total over those three; bananas
 * (bonus) never count. The shared computeAccTimeline can't be reused: it skips comboIgnore
 * results, which would drop tiny droplets.
 */
export declare function computeCatchAccTimeline(results: readonly HitResult[]): AccFrame[];
/**
 * Running score/combo/grade after each judged object. Dispatches on the replay's origin:
 * stable replays get ScoreV1, lazer replays get the standardised (1M-base) total —
 * matching what the .osr header's `score` field holds in each case.
 */
export declare function computeCatchScoreTimeline(objects: readonly CatchObject[], results: readonly HitResult[], beatmap: BeatmapData, replay: ReplayData, modDiff: ModDifficulty): ScoreFrame[];
/**
 * Console diagnostic: log our final score / max combo / accuracy + per-type
 * caught-vs-total tally against the .osr header, so discrepancies are easy to spot.
 * The header `score` is the stable ScoreV1 total for stable replays and the standardised
 * total for lazer replays — the same branch as our dispatch, so it's apples-to-apples per
 * replay. (score + maxCombo are the unambiguous checks; the header's katu/geki split for
 * catch is replay-dependent, so header accuracy is best-effort.)
 */
export declare function logCatchScoreCheck(results: readonly HitResult[], scoreFrames: readonly ScoreFrame[], accFrames: readonly AccFrame[], replay: ReplayData, modDiff: ModDifficulty): void;
