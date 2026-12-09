import type { SkinAssets } from '../../types/index';
import type { ManiaSession, ManiaStage } from './types';
import type { RenderOptions } from '../../renderer/Renderer';
export interface ManiaColumnLayout {
    /** Left edge in logical-canvas px. */
    x: number;
    width: number;
    /** Fallback texture suffix for default `mania-{note,key}{N}` filenames. */
    textureSuffix: '1' | '2' | 'S';
    isSpecial: boolean;
    /**
     * Resolved per-column sprite stems (already lower-cased; ready for skin lookup).
     * Each preserves the lazer fallback chain (see resolveColumnStems below).
     */
    noteStem: string;
    headStem: string;
    tailStem: string;
    bodyStem: string;
    keyStem: string;
    keyDownStem: string;
}
export interface ManiaLayout {
    /** Per absolute column index. */
    columns: readonly ManiaColumnLayout[];
    stageLeftX: number;
    stageRightX: number;
    /** Y of the hit line (where notes are judged). */
    hitTargetY: number;
    /** Pixel length of the scroll axis (top → hit line). */
    scrollLength: number;
}
/**
 * Whether the skin requests upscroll (`UpsideDown: 1` in the matched [Mania]
 * section). Seeds the Upscroll render-option default at session build — the user
 * can still flip it. Skins without a matching section default to downscroll.
 */
export declare function maniaSkinUpsideDown(skin: SkinAssets | undefined, totalColumns: number): boolean;
/**
 * Compute the static playfield geometry (per-column x/width, resolved sprite
 * stems, hit-line Y) for a column count + optional skin. All values are in the
 * renderer's 1280×720 logical-pixel space; skin.ini values (480-space) are
 * scaled in here. Built once per session and treated as immutable.
 */
export declare function buildManiaLayout(stages: readonly ManiaStage[], totalColumns: number, skin: SkinAssets | undefined): ManiaLayout;
/**
 * Render one frame of the mania playfield (stage, bar lines, notes, receptors,
 * lights, popups, mod overlays) at beatmap time `timeMs` onto a 1280×720
 * logical-pixel context. Pure draw call: reads only the immutable session plus
 * the live render options (scroll speed, upscroll, mod toggles).
 */
export declare function drawManiaPlayfield(ctx: CanvasRenderingContext2D, session: ManiaSession, timeMs: number, options: RenderOptions): void;
