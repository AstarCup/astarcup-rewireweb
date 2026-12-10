import { useCallback, useRef } from "react";

/** 复用单个 AudioContext（自动播放前需用户手势，故 ensure 在交互回调里调用） */
export function useAudioContext() {
  const ref = useRef<AudioContext | null>(null);
  return useCallback((): AudioContext | null => {
    try {
      if (!ref.current) ref.current = new AudioContext();
      if (ref.current.state === "suspended") void ref.current.resume();
      return ref.current;
    } catch {
      return null;
    }
  }, []);
}
