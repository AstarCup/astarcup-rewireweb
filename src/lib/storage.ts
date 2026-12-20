type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type StorageKind = "local" | "session";

function getStorage(kind: StorageKind): Storage | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    // 隐私模式 / 沙箱 iframe 中访问 storage getter 会直接抛错
    return undefined;
  }
}

function createSafeStorage(kind: StorageKind): StorageLike {
  return {
    getItem(key) {
      try {
        return getStorage(kind)?.getItem(key) ?? null;
      } catch {
        return null;
      }
    },
    setItem(key, value) {
      try {
        getStorage(kind)?.setItem(key, value);
      } catch {
        // 配额不足或存储被禁用时由调用方回退到内存状态
      }
    },
    removeItem(key) {
      try {
        getStorage(kind)?.removeItem(key);
      } catch {
        // 同上
      }
    },
  };
}

/** 不会因 storage getter 抛错而让整页崩溃的 localStorage/sessionStorage 包装。 */
export const safeLocalStorage = createSafeStorage("local");
export const safeSessionStorage = createSafeStorage("session");
