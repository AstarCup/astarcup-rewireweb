import { type LazerModIconTextures } from '../utils/modIcons.js';
import type { SkinAssets } from '../types/index.js';
/**
 * Run async tasks through a bounded pool. Browser image/audio decoders are themselves a small
 * internal pool, so firing hundreds at once only spikes GPU/RAM (and intermittently rejects in
 * Firefox); shared by the skin and storyboard decoders.
 */
export declare function runPooled(tasks: ReadonlyArray<() => Promise<void>>): Promise<void>;
/**
 * Loads a skin from a zipped archive (`.osk`/`.zip`) buffer: decodes all images and —
 * when `audioCtx` is provided — all sounds, and parses the root `skin.ini`. Asset keys
 * are normalized to lowercase forward-slash paths; sound keys are basenames.
 */
export declare function loadSkin(buffer: ArrayBuffer, audioCtx?: AudioContext): Promise<SkinAssets>;
/**
 * Merges two sound maps stem-aware: an overlay sound blocks every base sound sharing
 * its extension-stripped basename. Hitsound lookup walks extensions in a fixed order
 * (`.wav` → `.mp3` → `.ogg`), so a naive key-keyed merge would let a base
 * `soft-hitnormal.wav` survive alongside an overlay `soft-hitnormal.ogg` and win the
 * lookup; displacing the whole stem prevents that.
 */
export declare function mergeSounds(base: ReadonlyMap<string, AudioBuffer>, overlay: ReadonlyMap<string, AudioBuffer>): Map<string, AudioBuffer>;
/**
 * Layers `overlay`'s assets over `base`. Any image stem shipped by the overlay
 * (including 1×1 placeholder sprites) blocks all base variants of that stem, so @2x
 * preference can't pull base images through behind a deliberately blanked element.
 * An asset "family" is atomic: if the overlay ships any frame of a family
 * (`stem.png` OR any `stem-N.png`), it fully owns the family — e.g. an overlay's
 * single-file `mania-hit300g.png` blocks the base's animated `mania-hit300g-0/1/2.png`
 * frames (otherwise animation-frame lookup would walk `stem-N` first and play the
 * base's animation despite the override), and in reverse an overlay `mania-hit300g-0.png`
 * blocks the base's bare `mania-hit300g.png`. Sounds merge via `mergeSounds`; the
 * overlay's `skin.ini` config wins outright.
 */
export declare function mergeSkinAssets(base: SkinAssets, overlay: SkinAssets): SkinAssets;
/**
 * Loads (once — memoized module-wide, so the first call's `baseUrl` wins) the lazer
 * default hitsound samples from `${baseUrl}/<stem>.wav`. Individual fetch/decode
 * failures are skipped, so the returned map may be partial.
 */
export declare function loadLazerDefaultSounds(audioCtx: AudioContext, baseUrl?: string): Promise<Map<string, AudioBuffer>>;
/**
 * Loads (once — memoized module-wide, so the first call's `baseUrl` wins) osu!'s default
 * mod-icon textures from `${baseUrl}/mods/`. Returns null when the badge is missing;
 * otherwise the glyph map may be partial (fetch/decode failures are skipped). The HUD
 * composes them per session (`composeModIcon`) for mods the skin has no sprite for and for
 * mods carrying extended info such as a custom rate.
 */
export declare function loadLazerDefaultModIcons(baseUrl?: string): Promise<LazerModIconTextures | null>;
/**
 * Loads a skin from a static directory of pre-extracted files. Expects
 * `${baseUrl}/index.json` of shape `{ files: string[] }` listing every file path in
 * the skin; files that fail to fetch are skipped.
 */
export declare function loadSkinFromDir(baseUrl: string, audioCtx?: AudioContext): Promise<SkinAssets>;
