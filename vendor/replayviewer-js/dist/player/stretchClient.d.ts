/** True when the stretch will run off-thread (no synchronous main-thread freeze). */
export declare function stretchWorkerAvailable(): boolean;
/**
 * Pitch-preserved stretch of `input` by `tempo` (>1 = faster/DT, <1 = slower/HT), off the
 * main thread where possible. Resolves with a new stereo AudioBuffer allocated via `ctx`
 * (same contract as the sync `timeStretch`). Any worker failure — spawn, runtime error,
 * malformed reply — falls back to the synchronous stretch so the caller always gets a result.
 */
export declare function stretchAudioBuffer(input: AudioBuffer, tempo: number, ctx: BaseAudioContext): Promise<AudioBuffer>;
