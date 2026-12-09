/**
 * Turns a parsed storyboard into per-sprite, per-property command tracks that a pure evaluator
 * can binary-search each frame. Loops are expanded into concrete iterations here
 * (`StoryboardLoopingGroup` semantics), trigger groups are resolved against the replay's
 * gameplay events and expanded per firing, and each layer gets an index for the sprites alive
 * at a given time. The result depends on the storyboard text and the trigger events only, so
 * it can be shared by every renderer drawing the same replay.
 */
import type { StoryboardData, StoryboardSample, StoryboardOrigin, Cmd, LoopGroup } from './types.js';
import { type TriggerEvents } from './triggers.js';
/** Every command of one property of one sprite, sorted by (startTime, application order). */
export interface PropertyTrack<T> {
    /** `cmds[i].startTime`, for the binary search. */
    starts: Float64Array;
    cmds: Cmd<T>[];
    /** Index resolved by the previous evaluation (-1 = none); an optimisation only, never semantic. */
    last: number;
}
export interface CompiledSprite {
    kind: 'sprite' | 'animation';
    /** Storyboard path as written (cleaned); the renderer resolves it against the archive. */
    path: string;
    origin: StoryboardOrigin;
    initialX: number;
    initialY: number;
    /** Lifetime: drawn for `startTime <= t < endTimeForDisplay` (`DrawableStoryboardSprite` LifetimeStart/End). */
    startTime: number;
    endTimeForDisplay: number;
    /** Earliest command of any kind — the animation frame-0 anchor. */
    earliestTransformTime: number;
    /** Position in the layer's element list: the z-order (`.osu` elements first, then `.osb`). */
    order: number;
    x: PropertyTrack<number>;
    y: PropertyTrack<number>;
    scale: PropertyTrack<number>;
    vectorScale: PropertyTrack<[number, number]>;
    /** Radians. */
    rotation: PropertyTrack<number>;
    colour: PropertyTrack<[number, number, number]>;
    alpha: PropertyTrack<number>;
    blending: PropertyTrack<'additive' | 'inherit'>;
    flipH: PropertyTrack<boolean>;
    flipV: PropertyTrack<boolean>;
}
export interface CompiledAnimation extends CompiledSprite {
    kind: 'animation';
    frameCount: number;
    /** ms per frame. */
    frameDelay: number;
    loopType: 'LoopForever' | 'LoopOnce';
}
/** A `Video` event: the file plays from map time `offsetMs`, faded by its own `F` commands. */
export interface CompiledVideo {
    /** Storyboard path as written (cleaned); the host matches it against the loaded video file. */
    path: string;
    offsetMs: number;
    alpha: PropertyTrack<number>;
    /** Scale/move/colour/parameter commands on a video are not applied (only alpha is). */
    hasUnsupportedCommands: boolean;
}
export interface CompiledLayer {
    name: string;
    /** Higher draws first (further back). */
    depth: number;
    visibleWhenPassing: boolean;
    visibleWhenFailing: boolean;
    /** File order = z-order. */
    sprites: (CompiledSprite | CompiledAnimation)[];
    /** Sprites alive at `t` (lifetime only — visibility is the evaluator's call), in z-order.
     *  Returns a scratch array owned by the layer, valid until the next call. */
    activeAt(t: number): (CompiledSprite | CompiledAnimation)[];
}
export interface CompiledStoryboard {
    widescreen: boolean;
    replacesBackground: boolean;
    /** Back to front, videos and samples excluded; unknown-name layers sit between Foreground and Overlay. */
    layers: CompiledLayer[];
    /** Every `Video` event, in file order; drawn below every layer. */
    videos: CompiledVideo[];
    /** Whether any layer has a sprite to draw (a storyboard may carry only a video). */
    hasSprites: boolean;
    /** `DimmableStoryboard.storyboardMustAlwaysBePresent`: the Overlay layer or any sample keeps the storyboard present at dim 1. */
    mustAlwaysBePresent: boolean;
    /** Pass/Fail state at `t` (`DrawableStoryboard.passing`). Always passing: no health timeline exists. */
    passingAt(t: number): boolean;
}
/**
 * Expand a loop's commands into `totalIterations` copies (`StoryboardLoopingCommand` +
 * `TransformSequence.Loop`): iteration `k` is shifted by `k × period`, where the period is the
 * loop's own command extent (earliest inner start to latest inner end), not the `L` line's start
 * and not the largest relative end. A zero-length period would re-add the same transform every
 * frame in lazer; it plays once here.
 */
export declare function expandLoop<T>(cmds: readonly Cmd<T>[], loop: LoopGroup): Cmd<T>[];
/** Whether any sprite/animation carries commands inside a trigger group (the only sprites `triggerEvents` can affect). */
export declare function hasTriggerCommands(data: StoryboardData): boolean;
/**
 * The `Sample` events that play, ascending by time: those on a layer shown while passing. The
 * storyboard is always passing here, so a Fail-layer sample never plays (lazer never updates a
 * `DrawableStoryboardSample` on a hidden layer).
 */
export declare function playableStoryboardSamples(data: StoryboardData): StoryboardSample[];
/**
 * Compile every sprite/animation of a storyboard that can draw: those with scripted commands,
 * plus trigger-only sprites whose triggers fire for `triggerEvents` (videos and samples are
 * skipped). Without events, triggers never fire.
 */
export declare function compileStoryboard(data: StoryboardData, triggerEvents?: TriggerEvents): CompiledStoryboard;
