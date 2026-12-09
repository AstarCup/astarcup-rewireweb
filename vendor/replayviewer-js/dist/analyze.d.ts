import type { BeatmapData, ReplayData, HitResult } from './types/index';
import { type ModDifficulty } from './utils/modDifficulty';
import { type ScoreFrame } from './utils/scoreProcessor';
import { type AccFrame, type ComboFrame } from './renderer/HUDRenderer';
import { type URTimeline } from './renderer/URBarRenderer';
/** Everything `analyzeReplay` computes. All timelines are sorted by beatmap time (ms). */
export interface ReplayAnalysis {
    /** The replay's ruleset: 0 = osu!std, 1 = taiko, 2 = catch, 3 = mania. */
    mode: 0 | 1 | 2 | 3;
    /** Mod-adjusted difficulty (AR/CS/OD/HP, hit windows, speed, mod flags) used for judging. */
    modDiff: ModDifficulty;
    /** Per-object judgement events, in judgement order. */
    hitResults: readonly HitResult[];
    /** Score + grade timeline, one frame per scoring event. */
    scoreFrames: readonly ScoreFrame[];
    /** Running-accuracy timeline. */
    accFrames: readonly AccFrame[];
    /** Combo timeline (current + max combo). */
    comboFrames: readonly ComboFrame[];
    /** Hit-error (unstable rate) timeline; empty for catch (judgement is positional — no hit windows). */
    urTimeline: URTimeline;
}
/**
 * Judge a replay against its beatmap and compute the score/acc/combo/UR timelines,
 * without building a render session. Accepts std beatmaps for taiko/catch replays
 * (converted, as in-game); mania requires a mania beatmap. Throws on any other
 * beatmap/replay mode pairing.
 *
 * Note: for std replays this applies stacking to `beatmap` in place (idempotent —
 * offsets are recomputed from scratch each call).
 */
export declare function analyzeReplay(beatmap: BeatmapData, replay: ReplayData): ReplayAnalysis;
