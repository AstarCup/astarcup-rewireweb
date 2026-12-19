const LEGACY_PREFIX = "astracup-retro:";
const STORAGE_PREFIX = "astarcup-retro:";

/** 兼容早期把 AstarCup 拼成 Astracup 时写入的本地存储键。 */
export function migrateLegacyStorage(): void {
  try {
    const legacyKeys: string[] = [];
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (key?.startsWith(LEGACY_PREFIX)) legacyKeys.push(key);
    }
    for (const key of legacyKeys) {
      const nextKey = `${STORAGE_PREFIX}${key.slice(LEGACY_PREFIX.length)}`;
      if (window.localStorage.getItem(nextKey) == null) {
        window.localStorage.setItem(nextKey, window.localStorage.getItem(key) ?? "");
      }
      window.localStorage.removeItem(key);
    }
  } catch {
    // localStorage 不可用时忽略
  }
}
