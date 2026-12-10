import { useCallback, useRef, useState } from "react";
import { api } from "@/lib/api";
import { buildModRawJson } from "@/lib/mods";
import type { ModStatsResult } from "@/lib/types";
import type { RefMod } from "@/lib/ref";
import { emptyStatForm, toStatForm, type StatForm } from "./helpers";

type StatSource = object | null | undefined;

/**
 * 添加选图 / 调整参数两个弹窗共用的表单状态与 MOD 重算流程。
 * 谱面来源由 getBeatmap 提供（新解析的谱面或已有选图的 id），重算接口与顺序保护逻辑只写一份。
 */
export function useMapStatsForm(getBeatmap: () => StatSource) {
  const [stats, setStats] = useState<StatForm>(emptyStatForm);
  const [baseStats, setBaseStats] = useState<StatForm>(emptyStatForm);
  const [calcBusy, setCalcBusy] = useState(false);
  const [modGroup, setModGroup] = useState("NM");
  const [modPosition, setModPosition] = useState("");
  const [modRaw, setModRaw] = useState<RefMod[]>([]);
  const calcSeq = useRef(0);

  /** 用谱面原始数据 / 已有选图初始化（同时作为对比基线） */
  const init = useCallback((src: StatSource) => {
    const next = toStatForm(src);
    setStats(next);
    setBaseStats(next);
  }, []);

  /** 重置为新弹窗状态 */
  const reset = useCallback(() => {
    setStats(emptyStatForm());
    setBaseStats(emptyStatForm());
    setModGroup("NM");
    setModPosition("");
    setModRaw([]);
  }, []);

  /** 重算：数值以 MOD 选择器（RefMod[]）为准，旧请求结果按序号丢弃 */
  const calculateModStats = useCallback(
    async (modsRaw?: RefMod[]) => {
      const beatmap = getBeatmap();
      if (!beatmap) return;
      const reqRaw = modsRaw ?? modRaw;
      const seq = ++calcSeq.current;
      setCalcBusy(true);
      const res = await api.post<ModStatsResult>("/api/beatmaps/mod-stats", {
        beatmap,
        mods: reqRaw,
      });
      if (seq !== calcSeq.current) return;
      setCalcBusy(false);
      if (res.ok) setStats(toStatForm(res.data.modStats));
    },
    [getBeatmap, modRaw],
  );

  /** MOD 组切换：同步 MOD 选择器的默认配置，非 LZ / TB 自动重算 */
  const applyModGroup = useCallback(
    (v: string) => {
      setModGroup(v);
      const nextRaw = buildModRawJson(v);
      setModRaw(nextRaw);
      if (v !== "LZ" && v !== "TB") void calculateModStats(nextRaw);
    },
    [calculateModStats],
  );

  /** MOD 选择器手动改动：保存并重算 */
  const applyModsRaw = useCallback(
    (next: RefMod[]) => {
      setModRaw(next);
      void calculateModStats(next);
    },
    [calculateModStats],
  );

  return {
    stats,
    setStats,
    baseStats,
    calcBusy,
    modGroup,
    setModGroup,
    modPosition,
    setModPosition,
    modRaw,
    setModRaw,
    init,
    reset,
    calculateModStats,
    applyModGroup,
    applyModsRaw,
  };
}
