import type { ReplayData } from '../../types/index';
/** One of the four taiko keys. Matches TaikoAction enum order in osu.Game.Rulesets.Taiko/TaikoAction.cs. */
export type TaikoAction = 'LeftRim' | 'LeftCentre' | 'RightCentre' | 'RightRim';
/** A single key press (rising edge only) at `time` ms on the beatmap clock. */
export interface TaikoInputEvent {
    time: number;
    action: TaikoAction;
}
/**
 * Extract rising-edge key presses from a taiko replay's raw frames, sorted by
 * time. Accumulates timeDelta including negatives — lazer encodes audio lead-in
 * as the first frame's negative delta, and dropping it shifts the whole timeline
 * forward past every hit window.
 */
export declare function taikoFrames(replay: ReplayData): TaikoInputEvent[];
