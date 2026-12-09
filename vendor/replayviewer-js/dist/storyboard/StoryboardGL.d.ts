/**
 * WebGL2 sprite batcher for storyboard layers. Canvas 2D needs one `drawImage` per sprite and
 * an offscreen copy per tint colour; dense storyboards draw ten thousand tinted additive
 * particles per frame, which is far beyond what per-call 2D drawing sustains. Here every
 * sprite is a premultiplied-alpha quad with its tint and alpha in the vertex data, images live
 * in shelf-packed atlas pages, and a layer pass is a few `drawElements` calls.
 *
 * Blending is a single premultiplied source-over (`ONE, ONE_MINUS_SRC_ALPHA`); an additive
 * sprite writes alpha 0 from the fragment shader, which makes the equation `src + dst` —
 * exactly Canvas 2D's `lighter`. The drawing buffer is transparent and premultiplied, so the
 * host composites it with one ordinary `drawImage`; because premultiplied compositing is
 * associative, mixed normal/additive stacks come out identical to drawing them directly.
 *
 * Works on the main thread and in workers (`OffscreenCanvas`); `create` returns null when
 * WebGL2 is unavailable so callers can keep a 2D fallback.
 */
import type { StoryboardImage } from './StoryboardAssets.js';
/** One image's location in the atlas. */
export interface AtlasEntry {
    tex: WebGLTexture;
    u0: number;
    v0: number;
    u1: number;
    v1: number;
}
export interface AtlasPlacement {
    page: number;
    x: number;
    y: number;
}
/**
 * Shelf-pack `items` (sorted by height, then width) into `pageSize`² pages with `pad` px of
 * gutter on every side. Items that cannot fit a page even alone are returned in `dedicated`.
 * Pure, so the packing is unit-testable without a GPU.
 */
export declare function packAtlas(items: ReadonlyArray<{
    key: string;
    w: number;
    h: number;
}>, pageSize: number, pad: number): {
    pages: number;
    placements: Map<string, AtlasPlacement>;
    dedicated: string[];
};
export declare class StoryboardGL {
    /** Transparent, premultiplied drawing buffer sized to the host canvas's backing store. */
    readonly canvas: OffscreenCanvas;
    private readonly gl;
    private readonly program;
    private readonly vbo;
    private readonly ibo;
    private readonly verts;
    private readonly textures;
    private readonly entries;
    private quads;
    private boundTex;
    private lost;
    /**
     * Build the atlas for `images` (keyed by resolved archive path) on a `width`×`height` buffer.
     * Null when WebGL2 or `OffscreenCanvas` is unavailable, or when the context cannot be created.
     */
    static create(images: ReadonlyMap<string, StoryboardImage>, width: number, height: number): StoryboardGL | null;
    private constructor();
    private buildAtlas;
    /** True once the context was lost; the caller should fall back to 2D drawing. */
    get unusable(): boolean;
    /** Atlas location of a decoded image, by its archive key. */
    entry(key: string): AtlasEntry | undefined;
    /**
     * Start a pass: clear the buffer and set the scissor to `mask` (logical px; null = none).
     * `quality` is the backing-store scale of the host canvas (logical px → buffer px).
     */
    begin(mask: {
        x: number;
        y: number;
        w: number;
        h: number;
    } | null, quality: number): void;
    /**
     * Append one sprite. `c` holds its four corners in logical px, in texture order
     * (top-left, top-right, bottom-left, bottom-right). `r g b` are the tint already multiplied
     * by the sprite alpha; `a` is the sprite alpha, or 0 for an additive sprite.
     */
    quad(e: AtlasEntry, c: Float32Array, r: number, g: number, b: number, a: number): void;
    /** Draw whatever is pending. */
    end(): void;
    private flush;
    /** Release GPU resources and the context (browsers cap live WebGL contexts). */
    dispose(): void;
}
