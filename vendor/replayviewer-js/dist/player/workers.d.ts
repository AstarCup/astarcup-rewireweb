/** Names a consumer's manifest may map to worker bundle URLs. */
export type WorkerName = 'stretch' | 'export';
/** Worker-name → bundle-URL map; omitted entries stay unconfigured. */
export interface WorkerManifest {
    stretch?: string;
    export?: string;
}
/**
 * Register worker bundle URLs programmatically (merged over earlier calls). URLs set here
 * take precedence over the `window.__WORKER_JS__` manifest. Optional: with no worker URLs
 * configured at all, every worker consumer falls back to its synchronous main-thread path.
 */
export declare function configureWorkers(manifest: WorkerManifest): void;
/**
 * Bundle URL for `name` — from `configureWorkers` first, then the `window.__WORKER_JS__`
 * manifest — or null when unavailable.
 */
export declare function workerUrl(name: WorkerName): string | null;
/** True when `name` can plausibly be spawned (Worker exists + manifest entry present). */
export declare function workerAvailable(name: WorkerName): boolean;
/**
 * Spawn the named module worker, or return null if unavailable or construction throws.
 * Callers own the lifecycle (terminate() when done — workers are per-use, not pooled).
 */
export declare function spawnWorker(name: WorkerName): Worker | null;
