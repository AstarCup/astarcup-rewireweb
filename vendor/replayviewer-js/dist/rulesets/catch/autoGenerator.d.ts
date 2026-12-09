import type { CatchObject } from './types';
import type { ModDifficulty } from '../../utils/modDifficulty';
import type { AutoFrame } from '../../utils/autoReplay';
/**
 * Generate a perfect ("Auto") catch replay: a time-sorted AutoFrame list whose catcher path
 * catches every palpable object. `objects` must be the flat palpable list AFTER
 * `applyPositionOffsets` (effectiveX + hyperDash are read here) and in generation order
 * (top-level beatmap order, nested in emit order) — lazer's generator iterates HitObjects +
 * nested palpables in exactly that order, which our converter preserves.
 */
export declare function generateCatchAutoReplay(objects: readonly CatchObject[], modDiff: ModDifficulty): AutoFrame[];
