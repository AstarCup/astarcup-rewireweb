/**
 * Trigger resolution ahead of time. Lazer's `StoryboardTriggerController` fires a
 * `StoryboardTriggerGroup` at runtime whenever gameplay reports a matching event inside the
 * group's window; a replay is known in full, so every firing time is computed once here and the
 * compiler expands the group's commands into ordinary absolute-time commands. Pure and DOM-free.
 */
import type { TriggerGroup } from './types.js';
import type { PendingSound } from '../player/hitsoundSchedule.js';
/** One sample a hit object played, as lazer's `HitSampleInfo` describes it. */
export interface HitSampleFact {
    /** `hitnormal` or one of the three additions. */
    name: 'normal' | 'whistle' | 'finish' | 'clap';
    /** Sample bank: 1 normal, 2 soft, 3 drum. */
    bank: number;
    /** Custom sample index; `HitSampleInfo.Suffix` is set only for 2 and above. */
    index: number;
}
/** Every sample one hit object played at once (`GameplayState.LastPlayedSamples`). */
export interface HitSampleEvent {
    timeMs: number;
    samples: readonly HitSampleFact[];
}
/** A change of the storyboard's pass/fail state (`DrawableStoryboard.passing`). */
export interface PassingTransition {
    timeMs: number;
    passing: boolean;
}
/** The gameplay events trigger groups can fire on, each ascending by time. */
export interface TriggerEvents {
    hitSamples: readonly HitSampleEvent[];
    passing: readonly PassingTransition[];
}
export declare const NO_TRIGGER_EVENTS: TriggerEvents;
/** A parsed `HitSound…` trigger name (`HitSampleTriggerDefinition`); null = no filter. */
export interface HitSoundTriggerDef {
    normalBank: number | null;
    additionBank: number | null;
    additionName: 'whistle' | 'finish' | 'clap' | null;
    /** Custom-index digits, compared as text against the samples' suffix. */
    suffix: string | null;
}
/** `HitSampleTriggerDefinition.TryParse`; null when the name is not a hit-sound trigger. */
export declare function parseHitSoundTrigger(name: string): HitSoundTriggerDef | null;
/**
 * `HitSampleTriggerDefinition.Matches`: the hitnormal's bank must equal `normalBank` when set;
 * the addition name must be among the samples when set; some addition must use `additionBank`
 * when set; every sample's suffix must equal `suffix` when set. Lazer notes this is not exact
 * stable behaviour for bank-only triggers such as `HitSoundAllSoft` on objects without
 * additions (stable kept an addition bank even when no addition played).
 */
export declare function hitSoundTriggerMatches(def: HitSoundTriggerDef, samples: readonly HitSampleFact[]): boolean;
/**
 * Times at which `group` fires: the matching events inside its inclusive window
 * (`StoryboardTriggerGroup.ActiveAt`), ascending. `Passing`/`Failing` fire on transitions into
 * that state (the initial state is not a transition); `HitSound…` names fire on matching hit
 * samples; `HitObjectHit` and unknown names never fire.
 */
export declare function triggerFirings(group: TriggerGroup, events: TriggerEvents): number[];
/**
 * Per-hit sample events from a hitsound schedule (sorted by time): the per-stem entries that
 * share a time are one object's samples. Two objects sounding at the same instant (a mania
 * chord) merge into one event, which can only add matches for bank-combination triggers. Skin
 * effects (combo break, spinner bonus) are not hit samples; a custom-file sample replaces the
 * hitnormal with a file-named sample lazer's matcher treats as neither hitnormal nor addition.
 */
export declare function hitSampleEventsFromSchedule(sounds: readonly PendingSound[]): HitSampleEvent[];
