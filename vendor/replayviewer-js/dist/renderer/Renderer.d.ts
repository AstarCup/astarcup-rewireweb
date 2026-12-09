import type { BeatmapData, ReplayData, HitResult, HitSample } from '../types/index';
import type { SkinAssets } from '../types/index';
import type { TaikoInputEvent } from '../rulesets/taiko/input';
import type { ModDifficulty } from '../utils/modDifficulty';
import { type LazerModIconTextures } from '../utils/modIcons';
import { Player } from '../player/Player';
import { TimeMapper } from '../player/TimeMapper';
import { type ComboFrame } from './HUDRenderer';
import { type StoryboardRenderInputs } from '../storyboard/StoryboardRenderer';
/**
 * Live-mutable draw settings owned by a {@link Renderer} (exposed as `renderer.options`).
 * Mutating fields takes effect on the next drawn frame; no rebuild is needed.
 */
export interface RenderOptions {
    showJudgement: boolean;
    showKeyOverlay: boolean;
    showFollowpoints: boolean;
    showURBar: boolean;
    showModIcons: boolean;
    /** Draw the beatmap's storyboard sprites (no effect when the renderer was built without any). */
    showStoryboard: boolean;
    /** Draw the beatmap video (no effect when the renderer was built without a video source). */
    showVideo: boolean;
    /**
     * The host's user playback-rate multiplier (the one given to `AudioSync.setUserRate`), which
     * only the beatmap video needs: its decoder runs its own clock and must be told the speed.
     */
    userRate: number;
    /**
     * Arbitrary host-supplied HUD overlay, drawn after the built-in HUD each frame
     * (ctx is in logical 1280×720 coords; timeMs is beatmap time). Not structured-clonable —
     * senders shipping RenderOptions across a worker boundary must strip it (see
     * {@link ExportRenderBundle}).
     */
    hudOverlay?: (ctx: CanvasRenderingContext2D, timeMs: number) => void;
    /** Background darken amount, 0 (none) .. 1 (black). */
    backgroundDim: number;
    audioOffsetMs: number;
    qualityScale: 'auto' | 1 | 1.5 | 2 | 3;
    maniaScrollSpeed: number;
    maniaUpscroll: boolean;
    taikoFlyingHits: boolean;
    modHidden: boolean;
    modFlashlight: boolean;
    modFadeIn: boolean;
    modCover: boolean;
}
/**
 * Everything needed to rebuild this renderer in another JS context (e.g. an offline export
 * worker): plain data + structured-clonable assets only. The sender must strip `skin.sounds`
 * (AudioBuffers can't cross a worker boundary; the draw/build path never reads them) and
 * `options.hudOverlay` (functions aren't clonable; the receiver re-wires its own).
 * Produced by `exportBundle()`, consumed by `Renderer.buildForExport`.
 */
export interface ExportRenderBundle {
    replay: ReplayData;
    beatmap: BeatmapData;
    skin: SkinAssets;
    background: ImageBitmap | null;
    modDiff: ModDifficulty;
    options: RenderOptions;
    presentationDurationMs: number;
    introOffsetMs: number;
    outroOffsetMs: number;
    speed: number;
    lazerModIcons: LazerModIconTextures | null;
    /** The storyboard the live renderer was built with (its `ImageBitmap`s clone), or null. `video` is null: the live source is bound to the live clock — the receiver attaches its own before `buildForExport`. */
    storyboard: StoryboardRenderInputs | null;
}
/**
 * Top-level frame renderer. Owns the canvas (logical 1280×720, supersampled backing store),
 * builds the ruleset session (picked by `replay.mode`) in its constructor, and draws the
 * backdrop, gameplay, HUD, mod icons, and UR bar each frame. Drive it either live via
 * `start()`/`stop()` (rAF + player clock) or explicitly via `renderFrameAt(mapTimeMs)`.
 */
export declare class Renderer {
    private readonly canvas;
    private readonly player;
    private readonly replay;
    private readonly beatmap;
    private readonly skin;
    private readonly timeMapper;
    private readonly _background;
    private readonly modDiff;
    private readonly lazerModIcons;
    private readonly ctx;
    private readonly _ruleset;
    private readonly _session;
    private readonly _hitResults;
    private readonly _accFrames;
    private readonly _comboFrames;
    private readonly _scoreFrames;
    private readonly _urTimeline;
    private _rafId;
    private _running;
    readonly options: RenderOptions;
    private readonly _qualityTotal;
    private readonly _modIconRow;
    private readonly _bgDrawX;
    private readonly _bgDrawY;
    private readonly _bgDrawW;
    private readonly _bgDrawH;
    private readonly _oldOffsetMs;
    private _backdrop;
    private _backdropDim;
    private readonly _storyboard;
    private readonly _storyboardInputs;
    constructor(canvas: HTMLCanvasElement | OffscreenCanvas, player: Player, replay: ReplayData, beatmap: BeatmapData, skin: SkinAssets, timeMapper: TimeMapper, _background: (ImageBitmap | null) | undefined, modDiff: ModDifficulty, qualityOverride?: number, pageZoom?: number, lazerModIcons?: LazerModIconTextures | null, storyboard?: StoryboardRenderInputs | null);
    /**
     * Gameplay events storyboard triggers fire on: the replay's hit samples, from the same
     * schedule the audio plays (in draw time — the pre-v5 hitsound shift is not applied, since
     * `_draw` receives visual time). Pass/fail transitions are empty: the storyboard is always passing.
     */
    private _storyboardTriggerEvents;
    /**
     * Whether the storyboard toggle has anything to act on: sprites attached here, or `Sample`
     * events the session's audio plays (`AudioSync.setStoryboardSamples`). False for a video-only map.
     */
    get hasStoryboard(): boolean;
    /** Whether a beatmap video is attached (`showVideo` has no effect otherwise). */
    get hasVideo(): boolean;
    /** Per-object judgement results computed by the ruleset at construction (map-time ms). */
    get hitResults(): readonly HitResult[];
    /** Displayed combo timeline (lazer/stable-correct per ruleset). AudioSync uses it to gate
     * the combo-break sound on osu!'s "combo was > 20 before the break" rule. */
    get comboFrames(): readonly ComboFrame[];
    /** Mania-only: sourceIndex → HitSample lookup, so AudioSync can resolve per-press samples
     * for both Notes and HoldNote heads (holds aren't in beatmap.hitObjects). Null for std/taiko. */
    get maniaSamples(): ReadonlyMap<number, HitSample> | null;
    /** Taiko-only: presses that hit no object, so AudioSync can play a bare don/kat
     * for them on top of the note-tied hitsounds (empty-section / warm-up taps are
     * audible in stable). Null for std/mania. */
    get taikoGhostTaps(): readonly TaikoInputEvent[] | null;
    /** Score at the live player clock, using the same time math as the drawn HUD so
     * external displays stay in lockstep with the canvas. */
    currentScore(): number;
    /**
     * Score at an explicit, already-offset beatmap time (ms). `currentScore` reads the live
     * player clock; callers that drive time explicitly (export clones have a dummy Player)
     * read scores through this with the same map time they draw each frame at.
     */
    scoreAt(mapTimeMs: number): number;
    /** Pre-v5 visual lag (24ms / 0). Exposed so the export loop reproduces `_tick`'s time math. */
    get oldOffsetMs(): number;
    /**
     * Render a single frame for an absolute beatmap time (ms). Public entry for offline
     * callers (e.g. an export loop) that drive time explicitly instead of via the player
     * clock + rAF. The caller is responsible for applying the same audioOffset/oldOffset
     * math `_tick` does.
     */
    renderFrameAt(mapTimeMs: number): void;
    /**
     * Build a second renderer over the same replay/beatmap/skin, drawing into an offscreen
     * canvas at an explicit export quality (bypasses the MAX_QUALITY clamp). Re-runs
     * ruleset.build sized to `quality` — same cost as a skin-swap rebuild — and copies the
     * current draw options so "what you see is what you export". The live renderer is untouched.
     * `video` attaches a frame source for the beatmap video (the live one is bound to this
     * renderer's clock and is not passed on); see `prepareFrameAt`.
     */
    cloneForExport(canvas: OffscreenCanvas, quality: number, video?: StoryboardRenderInputs['video']): Renderer;
    private _storyboardForExport;
    /**
     * Snapshot everything `buildForExport` needs to rebuild this renderer in the export worker.
     * References, not copies — the caller structured-clones them across the worker boundary
     * (stripping skin sounds first) while the live session keeps its own.
     */
    exportBundle(): ExportRenderBundle;
    /**
     * The worker-side twin of `cloneForExport`: rebuild an export renderer from a transferred
     * bundle where no live renderer exists. Reconstructs the TimeMapper from the replay frames +
     * offsets (cheap, and faithful — same constructor inputs as the live one) and adopts the
     * bundle's options exactly as cloneForExport does.
     */
    static buildForExport(canvas: OffscreenCanvas, quality: number, b: ExportRenderBundle): Renderer;
    /**
     * Export helper: decode the beatmap video's frame for `mapTimeMs` so the following
     * `renderFrameAt(mapTimeMs)` draws it (no-op without a video source that supports `prepare`).
     */
    prepareFrameAt(mapTimeMs: number): Promise<void>;
    /** Begin the live requestAnimationFrame loop (idempotent). */
    start(): void;
    /** Halt the live loop and cancel any pending animation frame. */
    stop(): void;
    /** `stop()` plus release of GPU resources (the storyboard's WebGL context). Not reusable afterwards. */
    destroy(): void;
    private _tick;
    private _ensureBackdrop;
    private _blitBackdrop;
    private _draw;
}
