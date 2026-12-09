/**
 * Pure per-frame evaluation of a compiled storyboard sprite: the value of each property at time
 * `t` and the resulting draw state. Mirrors what osu!framework's transform tracker converges to
 * after `StoryboardSprite.ApplyTransforms` has pre-applied every command — the transform with
 * the latest start time that has begun wins, holds its end value after its end, and the first
 * command of each property seeds the value before it starts.
 *
 * The hot path allocates nothing: state is written into a caller-owned {@link SpriteState}, and
 * each track remembers the command it last resolved so forward playback is O(1) per property.
 */
import type { Cmd } from './types.js';
import type { CompiledSprite, CompiledAnimation, CompiledVideo, PropertyTrack } from './StoryboardCompiler.js';
export type Lerp<T> = (a: T, b: T, k: number) => T;
export declare const lerpNumber: Lerp<number>;
export declare const lerpVector: Lerp<[number, number]>;
/** Per-channel lerp with `k` clamped to 0..1 (the framework clamps for colours only). */
export declare const lerpColour: Lerp<[number, number, number]>;
/** Parameter commands are step functions: the start value holds until the end time. */
export declare const stepValue: <T>(a: T) => T;
/**
 * Value of one property at `t`. `track` holds every command for the property sorted by
 * (startTime, application order). Before the first command the first command's start value
 * applies (`ApplyInitialValue`); for parameter commands only when that command is instantaneous
 * (`IStoryboardCommand.ApplyInitialValue`: "only apply the start value if they have zero duration").
 */
export declare function valueAt<T>(track: PropertyTrack<T>, t: number, defaultValue: T, lerp: Lerp<T>, isParameter?: boolean): T;
/** `TransformCustom.valueAt` + `Interpolation.ValueAt` for one command. */
export declare function interpolate<T>(c: Cmd<T>, t: number, lerp: Lerp<T>): T;
export interface SpriteState {
    /** Storyboard units. */
    x: number;
    y: number;
    scale: number;
    vsx: number;
    vsy: number;
    /** Radians, clockwise on the y-down canvas. */
    rotation: number;
    r: number;
    g: number;
    b: number;
    alpha: number;
    additive: boolean;
    flipH: boolean;
    flipV: boolean;
}
/** A fresh state object for {@link spriteStateInto}. */
export declare function newSpriteState(): SpriteState;
/**
 * Draw state of a sprite at `t` written into `out`; false when it is not drawn: outside its
 * lifetime, invisible (`alpha % 1` wrap included — `DrawableStoryboardSprite.Update`:
 * `if (Alpha > 1) Alpha %= 1;`, the flicker idiom stable storyboards rely on), or at a NaN position.
 */
export declare function spriteStateInto(s: CompiledSprite, t: number, out: SpriteState): boolean;
/** Allocating convenience over {@link spriteStateInto}: the state at `t`, or null when not drawn. */
export declare function spriteStateAt(s: CompiledSprite, t: number): SpriteState | null;
/**
 * Frame shown by an animation at `t` (`AnimationClockComposite.PlaybackPosition` +
 * `Animation.updateFrameIndex`): frame 0 is anchored at the sprite's earliest transform time,
 * `LoopForever` wraps, `LoopOnce` holds the last frame, and time before the start clamps to
 * frame 0. Returns -1 for an animation with no frames.
 */
export declare function animationFrameIndex(a: CompiledAnimation, t: number): number;
/** Length of the linear fade a video gets at each end of its playback (`DrawableStoryboardVideo`). */
export declare const VIDEO_FADE_MS = 500;
/**
 * Alpha of a video at map time `t`: 0 outside `[offset, offset + duration]`, a linear 500 ms
 * fade-in after the offset and fade-out before the end, times the video's own `F` commands
 * (which run on map time, like a sprite's). `durationMs` null (not known yet) draws nothing.
 */
export declare function videoAlphaAt(v: CompiledVideo, t: number, durationMs: number | null): number;
