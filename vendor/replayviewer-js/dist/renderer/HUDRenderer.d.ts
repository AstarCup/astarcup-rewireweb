import type { HitResult, SkinAssets, LazerMod } from '../types/index';
import type { ScoreFrame } from '../utils/scoreProcessor';
import { type LazerModIconTextures } from '../utils/modIcons';
/** One point of the running-accuracy timeline: accuracy as of `time` (beatmap ms). */
export interface AccFrame {
    time: number;
    acc: number;
}
/**
 * Running accuracy after each judged object, in time order.
 * osu! acc = sum(judgements) / (300 × objectCount); slider sub-results and
 * combo-ignored ticks are excluded.
 */
export declare function computeAccTimeline(results: readonly HitResult[]): AccFrame[];
/** Taiko running accuracy: (great + 0.5×ok) / (great + ok + miss).
 * Scaling Ok to 150 in the 300-based sum reduces to exactly this. */
export declare function computeTaikoAccTimeline(results: readonly HitResult[]): AccFrame[];
/** One point of the displayed-combo timeline: combo value as of `time` (beatmap ms). */
export interface ComboFrame {
    time: number;
    combo: number;
}
/**
 * Displayed combo after each judged result, in time order. `comboBreak` resets the combo
 * and blocks the increment; a tail miss (judgement=0, comboBreak=false) leaves combo alone.
 */
export declare function computeComboTimeline(results: readonly HitResult[]): ComboFrame[];
/** One slot of the HUD mod-icon row; `bitmap` undefined ⇒ labelled-pill fallback. */
export interface ModIconSlot {
    readonly acronym: string;
    readonly bitmap: ImageBitmap | undefined;
}
/**
 * Resolve the mod-icon row for a score once (per renderer). `acronyms` comes from
 * `activeModAcronyms`; `lazerMods` is the replay's lazer mod list (undefined for stable).
 * Per mod: a mod with extended info (custom rate, single-setting DA) always gets osu!'s
 * composed icon with the text extension, as lazer shows it; otherwise the skin's
 * `selection-mod-*` sprite wins, then osu!'s plain composed icon, then the text pill.
 */
export declare function buildModIconRow(acronyms: readonly string[], lazerMods: readonly LazerMod[] | undefined, skin: SkinAssets | undefined, textures: LazerModIconTextures | null): ModIconSlot[];
/**
 * Draw the active-mod icon row under the accuracy readout (top-right), from a row resolved
 * by `buildModIconRow`.
 */
export declare function drawModIcons(ctx: CanvasRenderingContext2D, row: readonly ModIconSlot[]): void;
/** Draw the 8-digit zero-padded score (top-right) for the latest frame at or before `timeMs`. */
export declare function drawScore(ctx: CanvasRenderingContext2D, scoreFrames: readonly ScoreFrame[], timeMs: number, skin?: SkinAssets): void;
/** Draw the accuracy percentage readout (top-right, below the score); 100.00% before any hit. */
export declare function drawHUD(ctx: CanvasRenderingContext2D, accFrames: readonly AccFrame[], timeMs: number, skin?: SkinAssets): void;
/** Draw the std/taiko combo counter ("Nx") bottom-left, with a pop animation on change.
 * Hidden while combo is 0. */
export declare function drawCombo(ctx: CanvasRenderingContext2D, comboFrames: readonly ComboFrame[], timeMs: number, skin?: SkinAssets): void;
/**
 * Mania combo: centered on (centerX, centerY) with no `x` suffix, scaled bitmap glyphs,
 * pop animation on each change. Caller (mania ruleset) picks position from the stage
 * layout + skin's `ComboPosition`.
 */
export declare function drawManiaCombo(ctx: CanvasRenderingContext2D, comboFrames: readonly ComboFrame[], timeMs: number, centerX: number, centerY: number, skin?: SkinAssets): void;
