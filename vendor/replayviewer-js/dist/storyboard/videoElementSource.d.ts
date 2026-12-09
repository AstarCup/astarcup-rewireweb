/**
 * Beatmap video through an `HTMLVideoElement`: the browser demuxes and decodes (hardware where
 * it can), we draw the element's current frame and keep its clock within a small tolerance of
 * the map clock. Needs a DOM, so this is a factory a host calls explicitly; the module itself
 * loads anywhere.
 */
import type { StoryboardData } from './types.js';
import type { VideoFrameSource } from './VideoFrameSource.js';
/** Why a beatmap video will or will not play, decided before any decoding. */
export type VideoStatus = 
/** A file the browser may be able to play was attached (decode failure surfaces as `VideoFrameSource.failed`). */
{
    kind: 'playable';
}
/** The storyboard has no `Video` event. */
 | {
    kind: 'none';
}
/** A `Video` event exists but its file's bytes were not loaded (not requested, stripped from the archive, or missing). */
 | {
    kind: 'not-loaded';
}
/** The file's container (`.avi`, `.flv`, `.wmv`, `.mpg`) cannot be played by any browser. */
 | {
    kind: 'unsupported';
    ext: string;
};
/** Classify a storyboard's video against the bytes that were loaded for it. */
export declare function probeVideoSupport(data: StoryboardData | null, video: {
    path: string;
    bytes: Uint8Array;
} | null): VideoStatus;
/**
 * Play a beatmap video file through a `<video>` element (main thread only). Returns null
 * where there is no DOM, e.g. inside a worker; the caller then draws no video.
 */
export declare function createVideoElementSource(video: {
    path: string;
    bytes: Uint8Array;
}): VideoFrameSource | null;
