import type { HitResult } from '../../types/index';
import type { ModDifficulty } from '../../utils/modDifficulty';
import type { ManiaSession } from './types';
/** Judgement-derived lifecycle of one HoldNote, keyed by its sourceIndex in the session. */
export interface ManiaHoldState {
    /** Head judgement (0 = missed or auto-missed). */
    headJudgement: 305 | 300 | 200 | 100 | 50 | 0;
    /** When the user pressed the head. null if head was auto-missed (no press in window). */
    pressedAt: number | null;
    /** When the user released. null if the user held through end-of-song / never released. */
    releasedAt: number | null;
}
/**
 * Judge every object in the session against the decoded input events, per column.
 * Returns time-sorted HitResults (one per tap note; head/tail/body sub-results per
 * hold) plus a per-hold state map for rendering. Pure function of the session's
 * objects/inputEvents and the mod-adjusted hit windows in `modDiff` (all ms).
 */
export declare function computeManiaHitResults(session: ManiaSession, modDiff: ModDifficulty): {
    results: HitResult[];
    holdStates: Map<number, ManiaHoldState>;
};
