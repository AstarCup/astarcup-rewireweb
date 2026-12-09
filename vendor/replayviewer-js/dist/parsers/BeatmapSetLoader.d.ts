import { type Unzipped } from 'fflate';
import { type StoryboardImage } from '../storyboard/StoryboardAssets.js';
import type { StoryboardData } from '../storyboard/types.js';
/**
 * Asynchronous unzip via fflate's worker-backed API — keeps large (10–30 MB)
 * archive extraction off the main thread. Rejects on a corrupt archive.
 */
export declare function unzipAsync(data: Uint8Array): Promise<Unzipped>;
/**
 * Decoded contents of a beatmap set (`.osz`): the matched `.osu` file's raw bytes,
 * its decoded song audio and background (null when missing or undecodable), every
 * other decodable audio file (custom hitsounds) keyed by both lowercased basename and
 * lowercased full archive path, and — only when requested via {@link LoadBeatmapSetOptions} —
 * the storyboard, its decoded images, and the beatmap video's bytes.
 */
export interface BeatmapSetContents {
    osuBytes: Uint8Array;
    audioBuffer: AudioBuffer | null;
    background: ImageBitmap | null;
    beatmapSounds: Map<string, AudioBuffer>;
    /** The difficulty's `[Events]` merged with the set's shared `.osb`; null unless `storyboard` was requested. */
    storyboard: StoryboardData | null;
    /** Decoded storyboard images keyed by resolved lowercased archive path (see `resolveStoryboardPath`). Empty unless requested. */
    storyboardImages: Map<string, StoryboardImage>;
    /** Raw bytes of the first `Video` event's file (not decoded); null unless `video` was requested and the file exists. */
    video: {
        path: string;
        bytes: Uint8Array;
    } | null;
}
/** Opt-in extras for {@link loadBeatmapSet}; everything defaults to off. */
export interface LoadBeatmapSetOptions {
    /** Parse the storyboard (`.osu` events + shared `.osb`) and decode every image it references. */
    storyboard?: boolean;
    /** Extract the beatmap video's bytes (the `Video` event's file) for a video source to play. */
    video?: boolean;
    /** Cap on the summed RGBA bytes of decoded storyboard images; default 256 MiB. */
    storyboardBitmapBudgetBytes?: number;
    /**
     * Backing-store quality (device px per logical canvas px) storyboard images are decoded to
     * fit; default 1. Images a sprite can never show larger than this are downsized on decode.
     */
    storyboardDecodeQuality?: number;
}
/**
 * Filename of the `[Events]` background line (`0,0,"bg.png",…`), or `''`. The quotes are
 * optional — osu!'s beatmap decoder only trims them when present, and older maps omit them.
 */
export declare function extractBackgroundFilename(osuText: string): string;
/**
 * Unzips a `.osz` and returns the `.osu` whose MD5 matches `targetHash`, plus its decoded
 * song audio, background image, and custom hitsound samples. `targetHash === ''` accepts
 * the first `.osu` found (hash check skipped). `fetchOsuOverride` is an escape hatch for
 * stale archives (e.g. from a beatmap mirror) whose `.osu` no longer matches the replay
 * hash: it supplies a canonical `.osu` fetched elsewhere — only the `.osu` bytes are
 * replaced; audio/background/hitsounds still come from the archive. Throws when no
 * matching `.osu` can be found. `opts` opts into storyboard parsing + image decoding and
 * video-byte extraction, both off by default.
 */
export declare function loadBeatmapSet(buffer: ArrayBuffer, targetHash: string, audioCtx: AudioContext, fetchOsuOverride?: () => Promise<Uint8Array>, opts?: LoadBeatmapSetOptions): Promise<BeatmapSetContents>;
/**
 * Background-image-only counterpart to `loadBeatmapSet`: matches `targetHash` when
 * possible, otherwise uses the first `.osu`. Returns null on any failure.
 */
export declare function extractBeatmapBackground(buffer: ArrayBuffer, targetHash: string): Promise<ImageBitmap | null>;
