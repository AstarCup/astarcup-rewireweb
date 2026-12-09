/**
 * Draws a compiled storyboard's sprite layers for the renderer. Sprites are evaluated on the
 * CPU each frame and then drawn either through the WebGL2 batcher ({@link StoryboardGL} —
 * the normal path: a layer pass is a few draw calls whatever the sprite count) or, when WebGL2
 * is unavailable or the context was lost, one `drawImage` per sprite on the host's 2D context.
 * Both paths share the evaluation, culling and geometry; everything is `OffscreenCanvas` /
 * `ImageBitmap` + pure math, so it runs unchanged inside a worker.
 *
 * Per sprite the geometry reproduces osu!framework's `DrawInfo.ApplyTransform` order —
 * translate to the position, rotate, scale (flips and vector scale fold into the scale's sign),
 * then translate by the (flip-adjusted) origin — with the storyboard-space → canvas mapping
 * from `coords.ts`.
 */
import type { StoryboardData } from './types.js';
import type { StoryboardImage } from './StoryboardAssets.js';
import { type CompiledStoryboard } from './StoryboardCompiler.js';
import { type TriggerEvents } from './triggers.js';
import type { VideoFrameSource } from './VideoFrameSource.js';
/** What a renderer needs to draw a storyboard: the parsed model plus its decoded images. */
export interface StoryboardRenderInputs {
    data: StoryboardData;
    /** Keyed by resolved archive path (see `decodeStoryboardImages`). */
    images: Map<string, StoryboardImage>;
    /**
     * The beatmap video, decoded by `source`, for the `Video` event(s) naming `path` (the
     * resolved archive path). Null or absent draws no video. Not structured-clonable: export
     * bundles carry the storyboard without it.
     */
    video?: {
        path: string;
        source: VideoFrameSource;
    } | null;
}
/** The host canvas's backing store, so the GL buffer matches it pixel for pixel. */
export interface StoryboardSurface {
    width: number;
    height: number;
    /** Backing px per logical px (the host context's base scale). */
    quality: number;
}
export declare class StoryboardRenderer {
    readonly compiled: CompiledStoryboard;
    private readonly frames;
    private tints;
    private gl;
    private readonly quality;
    private readonly state;
    private readonly corners;
    private readonly mask;
    /** Layers drawn under the gameplay (everything but Overlay), back to front. */
    private readonly underlay;
    private readonly overlay;
    /** The `Video` events the attached source plays (usually one), with the source. */
    private readonly videos;
    private readonly videoSource;
    /** `triggerEvents`: the replay's gameplay events trigger groups fire on (none = triggers never fire). */
    constructor(inputs: StoryboardRenderInputs, surface: StoryboardSurface, triggerEvents?: TriggerEvents);
    /** Whether any layer has a sprite to draw (a storyboard may carry only a video). */
    get hasSprites(): boolean;
    /** Whether a video source is attached to a `Video` event of this storyboard. */
    get hasVideo(): boolean;
    /** The beatmap background is blacked out under a storyboard that draws it itself. */
    get replacesBackground(): boolean;
    /** Overlay-layer sprites or samples keep the storyboard present even at full dim. */
    get mustAlwaysBePresent(): boolean;
    /** True while sprites go through the WebGL batcher (false = 2D per-sprite fallback). */
    get usesWebGL(): boolean;
    /**
     * Keep the video source in step with the map clock; call once per drawn frame whether or not
     * the video is drawn, so a hidden video is paused and a shown one is already near its frame.
     * `rate` is playback speed relative to real time (mod speed × user rate).
     */
    syncVideo(t: number, playing: boolean, rate: number): void;
    /** Decode the video frame for map time `t` ahead of `drawVideo` (sources that support `prepare`). */
    prepareVideo(t: number): Promise<void>;
    /**
     * Draw the video frame(s) for map time `t`: cover-fit into the storyboard box (the full
     * canvas for a widescreen storyboard, the centred 4:3 box otherwise), unmasked, with the
     * fade-in/out and the video's own alpha commands.
     */
    drawVideo(ctx: CanvasRenderingContext2D, t: number): void;
    /** Draw every non-Overlay layer visible at `t` (Pass or Fail by the passing state), back to front. */
    drawUnderlay(ctx: CanvasRenderingContext2D, t: number): void;
    /**
     * Draw the Overlay layer, which sits above the gameplay but inside lazer's dimmable container:
     * `dimMul` (= 1 − dim) is folded into each sprite's tint.
     */
    drawOverlay(ctx: CanvasRenderingContext2D, t: number, dimMul: number): void;
    /** Release GPU resources. The renderer is unusable afterwards. */
    dispose(): void;
    private drawLayers;
    /** Frame image index for `s` at `t`, or -1 when it has none to draw. */
    private frameIndex;
    private drawLayersGL;
    private drawLayers2D;
    /**
     * Canvas-px corners of the sprite's texture box (top-left, top-right, bottom-left,
     * bottom-right) into `out`; false when the box misses the canvas / mask or the sprite has a
     * zero scale (lazer draws nothing either, and a singular matrix would be useless anyway).
     */
    private spriteCorners;
}
