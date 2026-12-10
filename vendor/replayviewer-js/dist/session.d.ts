import { type ModDifficulty } from './utils/modDifficulty.js';
import { Player } from './player/Player.js';
import { AudioSync } from './player/AudioSync.js';
import { TimeMapper } from './player/TimeMapper.js';
import { Renderer } from './renderer/Renderer.js';
import type { BeatmapData, ReplayData, SkinAssets } from './types/index.js';
import type { StoryboardData } from './storyboard/types.js';
import type { StoryboardImage } from './storyboard/StoryboardAssets.js';
import type { VideoFrameSource } from './storyboard/VideoFrameSource.js';
import { type VideoStatus } from './storyboard/videoElementSource.js';
/**
 * Decoded beatmap-set assets, reusable across sessions built from the same .osr
 * (skin swaps, match partners). Produced by createReplaySession from an .osz buffer
 * (exposed as CoreSession.assets); pass one back as `beatmapSet` to skip the unzip,
 * re-parse, and re-stack. Reuse assumes the same replay/mods — stacking has already
 * been applied with the original replay's mod difficulty.
 */
export interface BeatmapAssets {
    /** Parsed .osu with stacking applied and `rawOsu` attached. */
    readonly beatmap: BeatmapData;
    readonly songBuffer: AudioBuffer | null;
    readonly background: ImageBitmap | null;
    readonly beatmapSounds: Map<string, AudioBuffer>;
    /** Parsed storyboard, or null when not loaded (see `LoadBeatmapSetOptions.storyboard`). */
    readonly storyboard: StoryboardData | null;
    /** Decoded storyboard images keyed by resolved archive path; empty when not loaded. */
    readonly storyboardImages: Map<string, StoryboardImage>;
    /** Beatmap video bytes, or null when not loaded (see `LoadBeatmapSetOptions.video`). */
    readonly video: {
        path: string;
        bytes: Uint8Array;
    } | null;
}
export interface ReplaySessionInputs {
    canvas: HTMLCanvasElement;
    audioContext: AudioContext;
    /** .osr bytes, or pre-parsed (so callers with their own parse cache skip a re-parse). */
    replay: ArrayBuffer | ReplayData;
    /** .osz bytes, or a previous session's decoded assets (skin-swap/partner fast path). */
    beatmapSet: ArrayBuffer | BeatmapAssets;
    /** Fully merged skin, from buildSkin. */
    skin: SkinAssets;
    /** "Use beatmap hitsounds": beatmap samples override skin per stem. Default true (osu!'s default). */
    beatmapHitsounds?: boolean;
    /** Supplies the canonical .osu when the .osz contains no hash match (stale-mirror recovery). */
    fetchOsuOverride?: () => Promise<Uint8Array>;
    /** User playback-rate multiplier on top of the mod speed. Default 1. */
    userRate?: number;
    /**
     * Base URL of osu!'s default assets: the 12 hitsound wavs (see `loadLazerDefaultSounds`)
     * and, under `mods/`, the default mod-icon textures (see `loadLazerDefaultModIcons`).
     * Default `'skins/lazer-defaults'` relative to the page; a missing directory just weakens
     * the fallbacks (synthesized hitsounds, text-label mod icons).
     */
    lazerDefaultsUrl?: string;
    /**
     * On-screen zoom the host page applies to the canvas's CSS box; multiplies devicePixelRatio
     * in the 'auto' backing-store quality decision. Default 1 (canvas shown at CSS size).
     */
    pageZoom?: number;
    /**
     * Explicit backing-store quality (canvas pixels per logical pixel). Overrides the
     * devicePixelRatio-based 'auto' decision; lower values trade sharpness for FPS.
     */
    quality?: number;
    /**
     * Load the beatmap's storyboard from an `.osz` `beatmapSet` (parse + decode its images) and
     * draw it. Default false for a fresh archive; pre-loaded `BeatmapAssets` that carry a
     * storyboard draw it unless this is explicitly false. `RenderOptions.showStoryboard` toggles it live.
     */
    storyboard?: boolean;
    /**
     * Also play the beatmap video (the storyboard's `Video` event) through a `<video>` element,
     * which needs a DOM. Takes effect only with `storyboard`: a fresh `.osz` is then read with
     * its video bytes, pre-loaded `BeatmapAssets` play the bytes they carry unless this is
     * explicitly false. `RenderOptions.showVideo` toggles it live; `CoreSession.videoStatus`
     * says why nothing plays.
     */
    video?: boolean;
}
export interface CoreSession {
    readonly player: Player;
    readonly renderer: Renderer;
    readonly audioSync: AudioSync;
    readonly timeMapper: TimeMapper;
    readonly beatmap: BeatmapData;
    readonly replay: ReplayData;
    readonly modDiff: ModDifficulty;
    /** 0 = osu!std, 1 = taiko, 2 = catch, 3 = mania (the replay's ruleset). */
    readonly mode: 0 | 1 | 2 | 3;
    readonly introOffsetMs: number;
    readonly speed: number;
    readonly background: ImageBitmap | null;
    /** Decoded set assets for reuse via `beatmapSet` on a later build. Ownership stays with the caller. */
    readonly assets: BeatmapAssets;
    /** Whether the beatmap video can play, and if not why (`'none'` when the storyboard has no video). */
    readonly videoStatus: VideoStatus;
    /** The video decoder behind the renderer, or null; `failed` flips if the browser cannot decode the file. */
    readonly video: VideoFrameSource | null;
    /** Stops the RAF loop, releases audio nodes and the video decoder. Does not close `assets` bitmaps/buffers. */
    destroy(): void;
}
/**
 * Silent-intro trim: start playback 2 s before the first object's approach begins, but only
 * when that skips at least 4 s (short intros play in full). A storyboard whose earliest event
 * (`storyboardStartMs`) precedes that start pulls the start back to it, as osu! plays
 * storyboard intros — possibly before map time 0, which the `TimeMapper` allows.
 */
export declare function computeIntroOffsetMs(beatmap: BeatmapData, preempt: number, storyboardStartMs?: number | null): number;
/**
 * Merge an optional overlay skin over a base skin into the fully-merged SkinAssets a
 * session consumes. Handles the taiko pippidon single-owner rule (pass `mode: 1`) and
 * populates the dedicated spinnerImages channel from the overlay (or the base when no
 * overlay), so base-skin spinner sprites never leak into an overlay skin via the merge.
 */
export declare function buildSkin(base: SkinAssets, overlay?: SkinAssets, opts?: {
    mode?: number;
}): SkinAssets;
/**
 * Build an inert (not yet started) replay session: parse → mod difficulty → stacking →
 * sound merge + cache warm → time mapping → Player/Renderer/AudioSync. Start playback with
 * `renderer.start()` + `player.play()`; tear down with `destroy()`.
 */
export declare function createReplaySession(inputs: ReplaySessionInputs): Promise<CoreSession>;
