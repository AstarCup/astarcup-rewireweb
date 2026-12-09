/**
 * Storyboard asset resolution and decoding: locating the shared `.osb`, mapping storyboard paths
 * onto archive entries, and turning the referenced images into `ImageBitmap`s under a memory
 * budget. Everything here is worker-safe (`createImageBitmap` exists in workers; nothing touches
 * the DOM) and independent of how the archive was read — callers pass a lowercased,
 * `/`-separated full-path index of the `.osz`.
 */
import type { StoryboardData } from './types.js';
/** `Storyboard.GetStoragePathFromStoryboardPath`: extensions tried, in order, when a sprite path has none. */
export declare const IMAGE_EXTENSIONS: readonly [".jpg", ".jpeg", ".png"];
/** `StoryboardSampleInfo.LookupNames` fallbacks when a sample path has no extension. */
export declare const AUDIO_EXTENSIONS: readonly [".mp3", ".ogg", ".wav"];
/** Default cap on the summed RGBA bytes of every decoded storyboard image (256 MiB). */
export declare const STORYBOARD_BITMAP_BUDGET_BYTES: number;
/**
 * Default backing-store quality the resize cap assumes: no image is decoded larger than it can
 * appear on the 1280×720 logical canvas at 1 device px per canvas px, given its sprites' largest
 * scale command. Higher render qualities upsample such images rather than paying native-resolution
 * memory for every sprite; pass the actual quality to keep them sharp.
 */
export declare const DEFAULT_DECODE_QUALITY = 1;
/** Limits for {@link decodeStoryboardImages}. */
export interface StoryboardDecodeOptions {
    /** Cap on the summed RGBA bytes of every decoded image; default {@link STORYBOARD_BITMAP_BUDGET_BYTES}. */
    budgetBytes?: number;
    /** Backing-store quality (device px per logical canvas px) the resize cap targets; default {@link DEFAULT_DECODE_QUALITY}. */
    quality?: number;
}
/** Metadata the `.osb` filename is derived from (romanised `[Metadata]` keys + `AudioFilename`). */
export interface StoryboardFilenameMetadata {
    artist: string;
    title: string;
    creator: string;
    audioFilename: string;
}
/**
 * Stable's shared-storyboard filename, as lazer reproduces it (`WorkingBeatmapCache.getMainStoryboardFilename`):
 * `Artist - Title (Creator).osb`, falling back to the audio file's stem when the artist is empty,
 * with Windows-invalid filename characters removed (stable strips them: an artist written
 * `(CV: Name)` yields an `.osb` named `(CV Name)`). Match it case-insensitively against the
 * archive's basenames; an `.osb` under any other name is ignored, exactly as lazer does.
 */
export declare function storyboardFilename(meta: StoryboardFilenameMetadata): string;
/** Lowercased, `/`-separated, no leading `./` — the key form of every archive index used here. */
export declare function normaliseStoryboardPath(path: string): string;
/**
 * Resolve a storyboard path to an archive key (`Storyboard.GetStoragePathFromStoryboardPath` +
 * `BeatmapSetInfo.GetPathForFile`, an ordinal-ignore-case match): the exact path, else — when
 * the path carries no extension, as some old storyboards omit it — the path plus each candidate
 * extension in order. `index` holds lowercased full paths (`Map.has`/`Set.has`). Returns null
 * when nothing matches; lazer's texture store then yields null and the sprite draws nothing.
 */
export declare function resolveStoryboardPath(index: {
    has(key: string): boolean;
}, path: string, kind: 'image' | 'sample' | 'video'): string | null;
/**
 * Frame `i` of an animation: the index goes before the extension (`sb/a.png` → `sb/a0.png`),
 * or at the end when there is none. lazer replaces every dot in the path, which misbehaves on
 * dotted directories; stable's rule is the one storyboarders wrote against.
 */
export declare function animationFramePath(path: string, index: number): string;
/** One image the storyboard references, with the largest scale it is ever drawn at. */
export interface StoryboardImageRef {
    /** Normalised storyboard path (not yet resolved against the archive). */
    path: string;
    maxScale: number;
}
export interface StoryboardPaths {
    images: StoryboardImageRef[];
    samples: string[];
    videos: string[];
}
/**
 * Every file path a storyboard references, normalised and de-duplicated: sprite images,
 * animation frames `0..frameCount-1`, sample paths and video paths. `maxScale` is the largest
 * factor across all sprites sharing an image, so the decoder can cap its resolution.
 */
export declare function collectStoryboardPaths(data: StoryboardData): StoryboardPaths;
/** A decoded storyboard image. `width`/`height` are the file's native pixel size — the sprite's
 *  size in storyboard units for origin math — while `bitmap` may be smaller (resize cap). */
export interface StoryboardImage {
    bitmap: ImageBitmap;
    width: number;
    height: number;
}
/** Input to the decoder: resolved archive key, file bytes, and the largest scale drawn at. */
export interface StoryboardImageEntry {
    path: string;
    bytes: Uint8Array;
    maxScale: number;
}
export interface StoryboardDecodePlan {
    path: string;
    width: number;
    height: number;
    targetWidth: number;
    targetHeight: number;
}
/**
 * Native pixel size from a PNG `IHDR` or the first JPEG `SOF` marker, without decoding.
 * Null for anything else (the image is then decoded at whatever size it has).
 */
export declare function readImageSize(bytes: Uint8Array): {
    width: number;
    height: number;
} | null;
/**
 * Decide the decode size of every image. Per image: never wider than it can appear on the
 * canvas (`width × SB_SCALE × quality × maxScale`). Then, if the summed RGBA bytes still
 * exceed `budgetBytes`, shrink every image by `sqrt(budget / total)` (floored at 0.5×) and warn.
 * Pure, so the arithmetic can be checked without a browser.
 */
export declare function planStoryboardDecode(sizes: ReadonlyArray<{
    path: string;
    width: number;
    height: number;
    maxScale: number;
}>, opts?: StoryboardDecodeOptions): StoryboardDecodePlan[];
/**
 * Decode storyboard images into bitmaps under the resize cap and budget of
 * {@link planStoryboardDecode}, through a bounded pool. Every decode is guarded: a corrupt or
 * unsupported file is warned about and left out, so its sprites simply draw nothing.
 * Keys are the entries' `path`s (resolved archive keys).
 */
export declare function decodeStoryboardImages(entries: ReadonlyArray<StoryboardImageEntry>, opts?: StoryboardDecodeOptions): Promise<Map<string, StoryboardImage>>;
