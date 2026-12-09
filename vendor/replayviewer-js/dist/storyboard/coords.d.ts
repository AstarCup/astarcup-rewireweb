/**
 * Storyboard coordinate space on the logical 1280×720 canvas.
 *
 * lazer's `DrawableStoryboard` is a 480-unit-tall box scaled to the window height and centred,
 * with sprites positioned inside a 640×480 element box centred in it. At a 720 px window height
 * that is 1.5 canvas px per storyboard unit and a 160 px left margin, for widescreen and 4:3
 * storyboards alike — the aspect only changes the mask (`DrawableStoryboardLayer.Masking`):
 * a 4:3 storyboard never draws outside `0…640`, a widescreen one extends to `−106.67…746.67`,
 * which is exactly the full canvas width. osu!'s playfield sits at storyboard `(64, 56)…(576, 440)`,
 * the same place the std renderer puts it, so note-anchored sprites line up.
 */
import type { StoryboardOrigin } from './types.js';
export declare const SB_WIDTH = 640;
export declare const SB_HEIGHT = 480;
export declare const CANVAS_W = 1280;
export declare const CANVAS_H = 720;
/** Canvas px per storyboard unit. */
export declare const SB_SCALE: number;
/** The 640-wide element box is centred on the canvas. */
export declare const SB_OFFSET_X: number;
export declare const SB_OFFSET_Y = 0;
/** Storyboard units → canvas px. */
export declare function toCanvasX(x: number): number;
export declare function toCanvasY(y: number): number;
/** Canvas-px clip rectangle for a non-video layer; null when nothing needs clipping (widescreen). */
export declare function layerMaskRect(widescreen: boolean): {
    x: number;
    y: number;
    w: number;
    h: number;
} | null;
/**
 * Anchor fractions after `StoryboardExtensions.AdjustOrigin`: a horizontal flip (or a negative
 * vector-scale x — the two cancel, hence the XOR in the caller) swaps x0 ↔ x2, and likewise for
 * y, so a flipped sprite mirrors in place instead of jumping to the other side of its origin.
 */
export declare function originAnchor(origin: StoryboardOrigin, flipX: boolean, flipY: boolean): [number, number];
