import type { BeatmapData, ReplayData, SkinAssets, HitResult } from '../../types/index';
import type { ModDifficulty } from '../../utils/modDifficulty';
import type { AccFrame, ComboFrame } from '../../renderer/HUDRenderer';
import type { ScoreFrame } from '../../utils/scoreProcessor';
import type { URTimeline } from '../../renderer/URBarRenderer';
import type { Ruleset } from '../Ruleset';
import { type SpinnerAngleData } from '../../utils/hitJudge';
import { Flashlight } from '../../renderer/FlashlightRenderer';
/**
 * Immutable per-replay state for osu!standard, produced once by
 * `stdRuleset.build`. Everything derivable from the beatmap + replay is
 * precomputed here (judgements, spinner rotation, slider tracking, HUD
 * timelines); `draw` only reads.
 */
export interface StdSession {
    readonly beatmap: BeatmapData;
    readonly replay: ReplayData;
    readonly modDiff: ModDifficulty;
    readonly skin: SkinAssets;
    readonly hitResults: HitResult[];
    readonly spinnerAngles: Map<number, SpinnerAngleData>;
    readonly trackingIntervals: {
        start: number;
        end: number;
    }[];
    readonly flashlight: Flashlight | null;
    readonly accFrames: AccFrame[];
    readonly comboFrames: ComboFrame[];
    readonly scoreFrames: ScoreFrame[];
    readonly urTimeline: URTimeline;
    readonly qualityTotal: number;
}
/**
 * osu!standard implementation of the {@link Ruleset} interface. `build` runs
 * hit judgement over the replay's cursor/key frames and precomputes all HUD
 * timelines; `draw` layers followpoints, hit objects, judgements, flashlight,
 * cursor and key overlay per the render options.
 */
export declare const stdRuleset: Ruleset<StdSession>;
