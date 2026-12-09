import type { HitResult } from '../../types/index';
import type { ModDifficulty } from '../../utils/modDifficulty';
import type { TaikoSession } from './types';
import type { TaikoInputEvent } from './input';
/**
 * Per-press taiko judgement.
 *
 * Invariant relied on by computeTaikoURTimeline: emits exactly one
 * non-comboIgnore result per TaikoHit (real press OR auto-miss), pushed in
 * source order. The final time-sort preserves that relative order because
 * auto-miss times (h.time + missW) are monotonic in source order.
 *
 * Also returns ghostTaps: presses that interacted with NO object — no Hit
 * within the miss window and outside every drum-roll/swell span. These carry
 * no judgement (they don't touch score/acc/combo); AudioSync plays a bare
 * don/kat for them so empty-section taps and warm-up taps are audible, the way
 * stable's drum sounds on any key press.
 */
/** Output of {@link computeTaikoHitResults}: time-sorted judgements plus unmatched presses. */
export interface TaikoJudgeResult {
    results: HitResult[];
    ghostTaps: TaikoInputEvent[];
}
/**
 * Judge every input event against the session's converted objects, mirroring
 * lazer's per-press taiko rules (colour check, strong pairing, drum-roll tick
 * consumption, swell alternation, auto-miss expiry). Hit windows come from the
 * mod-adjusted `modDiff.taikoHitWindow*` values; times are milliseconds.
 */
export declare function computeTaikoHitResults(session: TaikoSession, modDiff: ModDifficulty): TaikoJudgeResult;
