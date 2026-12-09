import type { HitResult } from '../../types/index';
import type { ModDifficulty } from '../../utils/modDifficulty';
import type { ScoreFrame } from '../../utils/scoreProcessor';
import type { AccFrame, ComboFrame } from '../../renderer/HUDRenderer';
import type { ManiaHitObject, ManiaHoldNote } from './types';
/**
 * Accumulated head/tail/body sub-results for one HoldNote, collected while
 * walking the flat HitResult stream. Judgement values are the hit-value buckets
 * (305/300/200/100/50/0); times are in beatmap ms. Input to {@link combineLN}.
 */
export type SubResults = {
    head?: 305 | 300 | 200 | 100 | 50 | 0;
    tail?: 305 | 300 | 200 | 100 | 50 | 0;
    headTime?: number;
    tailTime?: number;
    bodyBroken: boolean;
    /** Time the LN's "single judgement" resolves at — the latest of head/tail/body times. */
    resolveTime: number;
};
/**
 * Collapse a HoldNote's head + tail + body sub-results into the single per-LN
 * judgement that stable (ScoreV1) uses (osu! wiki, Gameplay/Judgement/osu!mania).
 * The bucket is derived from BOTH the head timing error and the SUM of head +
 * tail absolute errors, each against the mod-adjusted note windows scaled by
 * stable's LN leniency factors — so LNs CAN reach MAX (305; replays show
 * countGeki exceeding the tap-note count). Head/tail errors are reconstructed
 * from the sub-result times vs the hold's start/end (raw errors are not stored).
 * Miss (0) if either side missed or the body broke.
 */
export declare function combineLN(sub: SubResults, hold: ManiaHoldNote, m: ModDifficulty): 305 | 300 | 200 | 100 | 50 | 0;
/**
 * Mania accuracy timeline. Excludes HoldNote bodies (non-acc in both V1 and V2).
 * V1: denominator 300 (Perfect and Great both display as 100%, matching stable).
 * V2: denominator 305 (Perfect=305, Great=300/305=98.36%, matching lazer).
 */
export declare function computeManiaAccTimeline(results: readonly HitResult[], modDiff: ModDifficulty): AccFrame[];
/**
 * Mania combo timeline.
 * V2 (lazer): head/tail each +1; body IgnoreHit = no change on success, ComboBreak resets.
 * V1 (stable): one combo event per object — HoldNote = single +1 (hit) or reset (miss/break).
 * The two diverge by 2× per LN, so we don't share the generic computeComboTimeline.
 */
export declare function computeManiaComboTimeline(results: readonly HitResult[], objects: readonly ManiaHitObject[], modDiff: ModDifficulty): ComboFrame[];
/**
 * Score timeline for the HUD: one frame (time, score, combo, maxCombo, grade)
 * per scoring event. Uses lazer's ScoreV2 formula when `modDiff.isLazer`, else
 * stable's mania ScoreV1 (see the formulas at the top of this module).
 */
export declare function computeManiaScoreTimeline(results: readonly HitResult[], objects: readonly ManiaHitObject[], modDiff: ModDifficulty): ScoreFrame[];
