import type { Ruleset } from '../Ruleset';
import type { CatchSession } from './types';
export type { CatchSession } from './types';
/**
 * The osu!catch ruleset implementation: builds a {@link CatchSession} from a parsed
 * beatmap + replay (conversion → position offsets → catcher path → judgement → timelines)
 * and renders the playfield each frame. All times are beatmap milliseconds.
 */
export declare const catchRuleset: Ruleset<CatchSession>;
