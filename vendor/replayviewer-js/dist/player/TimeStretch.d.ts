/** Planar stereo output of `timeStretchChannels`: left/right channel data at the input sample rate. */
export interface StretchedChannels {
    L: Float32Array;
    R: Float32Array;
}
/**
 * Time-stretch planar stereo channel data by `tempo` (>1 shortens = DT, <1 lengthens = HT),
 * preserving pitch. Pass the same array as `L` and `R` for mono (fanned out to stereo —
 * SoundTouch's WSOLA is stereo-interleaved). Pure computation; safe in a Worker.
 */
export declare function timeStretchChannels(L: Float32Array, R: Float32Array, sampleRate: number, tempo: number): StretchedChannels;
/**
 * Time-stretch `input` by `tempo`, preserving pitch. Returns a new stereo AudioBuffer at the
 * input's sample rate, allocated via `ctx` (any BaseAudioContext — e.g. the export's
 * OfflineAudioContext). `tempo === 1` returns the input unchanged. SYNCHRONOUS (a main-thread
 * freeze for long inputs) — prefer stretchClient.ts's worker path where available.
 */
export declare function timeStretch(input: AudioBuffer, tempo: number, ctx: BaseAudioContext): AudioBuffer;
