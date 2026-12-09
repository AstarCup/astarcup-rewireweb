import type { HitResult } from '../../types/index';
import type { CatchObject } from './types';
import type { CatcherFrame } from './input';
/**
 * Positional hit judgement — catch has NO hit windows. For each palpable object
 * (fruit/droplet/tinyDroplet/banana; the JuiceStream/BananaShower containers were already
 * flattened away in conversion), sample the interpolated+clamped catcher X at the object's
 * StartTime and run the 1-D overlap test (Catcher.CanCatch):
 *
 *     caught  ⇔  |effectiveX − catcherX| ≤ catchWidth/2
 *
 * Both X values live in the unscaled 0..512 osu-px domain (effectiveX clamped by the
 * position pass, catcherX clamped after interpolation by sampleCatcherX), so the test is
 * purely 1-D.
 *
 * Emits exactly one HitResult per object (in start-time order), tagged with `catchType`
 * for the score/acc/combo timelines:
 *  - Fruit       → 300, comboBreak on miss   (Great;      affects combo + accuracy)
 *  - Droplet     → 100, comboBreak on miss   (LargeTick;  affects combo + accuracy)
 *  - TinyDroplet → 50,  comboIgnore          (SmallTick;  accuracy only, combo-neutral)
 *  - Banana      → bonus, comboIgnore        (LargeBonus; neither combo nor accuracy)
 * A miss is judgement 0. comboIgnore results never break combo, so tiny-droplet and banana
 * misses never count as a miss/sliderbreak (e.g. on the scrub bar). objectIndex is the source
 * .osu index; x is effectiveX (y unused — catch is 1-D).
 */
export declare function computeCatchHitResults(objects: readonly CatchObject[], catcherPath: readonly CatcherFrame[], cs: number): HitResult[];
/**
 * Console diagnostic: for every MISSED fruit/droplet (the combo-breaking misses), recompute
 * the exact catch test and report how far the object sat outside the plate. On a play the
 * .osr reports as an FC, every row is a FALSE miss:
 *   • overBy ~1-5px  → near-edge / stable frame-quantization floor (irreducible-ish).
 *   • overBy large   → the object's EffectiveX or the decoded catcher path is wrong for it.
 *   • hyper=true cluster → hyperdash handling.
 * Logs a collapsed group; no-op when there are no misses.
 */
export declare function logCatchMissReport(objects: readonly CatchObject[], catcherPath: readonly CatcherFrame[], cs: number): void;
