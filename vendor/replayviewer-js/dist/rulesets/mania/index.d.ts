import type { Ruleset } from '../Ruleset';
import type { ManiaSession } from './types';
export type { ManiaSession } from './types';
/**
 * osu!mania ruleset implementation. `build` converts a native (mode 3) beatmap +
 * replay into an immutable {@link ManiaSession} (objects, input events, layout,
 * scroll table, judgements, score/acc/combo timelines); `draw` renders one frame
 * of the playfield at the given time. All timeline accessors return precomputed,
 * time-sorted arrays owned by the session.
 */
export declare const maniaRuleset: Ruleset<ManiaSession>;
