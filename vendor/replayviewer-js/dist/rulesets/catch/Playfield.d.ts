import type { CatchSession } from './types';
import type { RenderOptions } from '../../renderer/Renderer';
/**
 * Draw the complete catch playfield for one frame at `timeMs` (beatmap ms): falling objects,
 * the replay-driven catcher + feedback, optional Hidden/Flashlight mod effects, and the
 * catcher-tracking combo counter. Pure function of (session, timeMs, options) apart from
 * lazily-built per-session caches, so it is scrub/rewind-safe.
 */
export declare function drawCatchPlayfield(ctx: CanvasRenderingContext2D, session: CatchSession, timeMs: number, options: RenderOptions): void;
