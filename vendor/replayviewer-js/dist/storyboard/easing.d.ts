/**
 * Storyboard easing curves — `osu.Framework/Graphics/Transforms/DefaultEasingFunction.cs`.
 * The storyboard integer is cast straight to the `Easing` enum, so the case index below IS the
 * value written in the file; anything outside 0..35 falls through to linear.
 */
/** Map normalised progress `t` (0..1) through storyboard easing `easing`. */
export declare function applyEasing(easing: number, t: number): number;
