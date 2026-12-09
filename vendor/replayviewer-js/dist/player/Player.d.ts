/**
 * Silent playback clock: tracks presentation time (ms) over a fixed duration with
 * play/pause/seek, deriving elapsed time from a pluggable monotonic clock. Used when no
 * audio clock is available; when audio is present, drive it via `setClockFn` with the
 * audio clock so both stay in sync.
 */
export declare class Player {
    private _currentTimeMs;
    private _playing;
    private _lastClockMs;
    private _clockFn;
    readonly durationMs: number;
    constructor(durationMs: number);
    /** Replace the time source. `fn` must return monotonically increasing ms; pass null to restore `performance.now()`. */
    setClockFn(fn: (() => number) | null): void;
    /** Current presentation time in ms, clamped to `[0, durationMs]`. */
    get currentTimeMs(): number;
    get isPlaying(): boolean;
    /** Start advancing the clock; restarts from 0 if playback had reached the end. */
    play(): void;
    pause(): void;
    /** Jump to `ms` (clamped to `[0, durationMs]`) without changing the play/pause state. */
    seek(ms: number): void;
}
