import type { Ruleset } from '../Ruleset';
import type { TaikoSession } from './types';
export type { TaikoSession, TaikoHitObject, TaikoHit, TaikoDrumRoll, TaikoSwell, SwellProgress } from './types';
export type { TaikoAction, TaikoInputEvent } from './input';
/**
 * osu!taiko implementation of the {@link Ruleset} interface. `build` converts the
 * beatmap through the TaikoBeatmapConverter port (native taiko or std converts),
 * judges the replay's key presses, and precomputes scroll velocities plus all HUD
 * timelines; `draw` renders the scrolling lane via `drawTaikoPlayfield`.
 */
export declare const taikoRuleset: Ruleset<TaikoSession>;
