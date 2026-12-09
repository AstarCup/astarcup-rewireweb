/**
 * LegacyRandom — byte-for-byte port of osu!framework's `LegacyRandom` (== osu!stable's
 * `FastRandom`), the xorshift PRNG that drives catch position generation. A single
 * `LegacyRandom(1337)` is shared across a beatmap's whole offset pass; the exact NUMBER and
 * ORDER of draws must match ppy/osu or every generated fruit X drifts.
 *
 * Cast discipline: every uint32 op is normalised with `>>> 0` to match C# `uint`
 * wrap/overflow (e.g. `x << 11` overflows as a signed int in JS — `>>> 0` re-normalises it).
 * No `Math.imul`: the core step is XOR/shift only, all 32-bit-safe. `Math.trunc` reproduces
 * C#'s `(int)` truncation-toward-zero — load-bearing for negative results (e.g. the
 * tiny-droplet `Next(-20, 20)`).
 *
 * `nextBool` keeps its own `bitBuffer`/`bitIndex` but refills from the shared core stream via
 * `nextUInt`, so bools and ints interleave on one stream — carry both or HardRock desyncs.
 */
export declare class LegacyRandom {
    private x;
    private y;
    private z;
    private w;
    private bitBuffer;
    private bitIndex;
    static readonly INT_TO_REAL: number;
    static readonly INT_MASK = 2147483647;
    constructor(seed?: number);
    /** Core xorshift128 step: NextUInt(), range [0, 2^32). */
    nextUInt(): number;
    /** Next() => (int)(int_mask & NextUInt()), range [0, 2^31). */
    next(): number;
    /** NextDouble() => int_to_real * Next(), range [0, 1). */
    nextDouble(): number;
    /** Next(int lo, int hi) => (int)(lo + NextDouble() * (hi - lo)). */
    nextIntRange(lo: number, hi: number): number;
    /** Next(double lo, double hi) — identical formula; distinct overload at the C# call sites. */
    nextDoubleRange(lo: number, hi: number): number;
    /** NextBool(): one bit per call from a 32-bit buffer refilled via nextUInt(). */
    nextBool(): boolean;
}
