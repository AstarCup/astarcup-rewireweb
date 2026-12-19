import { fmtInt } from "@/lib/format";
import type { SeasonMappoolStat } from "@/lib/types";
import { fmtNum } from "./helpers";

function statusRows(row: SeasonMappoolStat) {
  return [
    {
      key: "approved",
      label: "已审核",
      count: row.count,
      star: row.avgStarRating,
      ar: row.avgAr,
      cs: row.avgCs,
      od: row.avgOd,
      hp: row.avgHp,
      bpm: row.avgBpm,
      length: row.avgLength,
      maxCombo: row.avgMaxCombo,
    },
    {
      key: "testing",
      label: "测图中",
      count: row.testingCount,
      star: row.avgStarRatingTesting,
      ar: row.avgArTesting,
      cs: row.avgCsTesting,
      od: row.avgOdTesting,
      hp: row.avgHpTesting,
      bpm: row.avgBpmTesting,
      length: row.avgLengthTesting,
      maxCombo: row.avgMaxComboTesting,
    },
    {
      key: "pending",
      label: "待审",
      count: row.pendingCount,
      star: row.avgStarRatingPending,
      ar: row.avgArPending,
      cs: row.avgCsPending,
      od: row.avgOdPending,
      hp: row.avgHpPending,
      bpm: row.avgBpmPending,
      length: row.avgLengthPending,
      maxCombo: row.avgMaxComboPending,
    },
  ];
}

export default function StageStats({
  rows,
  loading,
  error,
  onRetry,
}: {
  rows: SeasonMappoolStat[];
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
}) {
  if (loading && rows.length === 0) {
    return <div className="mp-stats mp-stats--message xp-muted">正在获取阶段统计…</div>;
  }
  if (error) {
    return (
      <div className="mp-stats mp-stats--message xp-muted">
        <span>阶段统计暂不可用：{error}</span>
        {onRetry && (
          <button type="button" className="xp-btn xp-btn--small" onClick={onRetry}>
            重试
          </button>
        )}
      </div>
    );
  }
  if (rows.length === 0) {
    return <div className="mp-stats mp-stats--message xp-muted">暂无该赛季的阶段统计</div>;
  }
  return (
    <div className="mp-stats">
      {rows.map((row) => (
        <section key={row.category} className="mp-stage">
          <div className="mp-stage-head">
            <span className="mp-stage-title">{row.label}</span>
            <span className="mp-stage-counts">
              <span className="xp-badge mp-badge mp-badge--approved">已审核 {fmtInt(row.count)}</span>
              <span className="xp-badge mp-badge mp-badge--testing">
                测图中 {fmtInt(row.testingCount)}
              </span>
              <span className="xp-badge mp-badge mp-badge--pending">
                待审 {fmtInt(row.pendingCount)}
              </span>
            </span>
          </div>
          <div className="mp-stage-scroll">
            <table className="xp-table mp-stage-table">
              <thead>
                <tr>
                  <th>状态</th>
                  <th className="xp-table__num">数量</th>
                  <th className="xp-table__num">★</th>
                  <th className="xp-table__num">AR</th>
                  <th className="xp-table__num">CS</th>
                  <th className="xp-table__num">OD</th>
                  <th className="xp-table__num">HP</th>
                  <th className="xp-table__num">BPM</th>
                  <th className="xp-table__num">时长</th>
                  <th className="xp-table__num">MaxCombo</th>
                </tr>
              </thead>
              <tbody>
                {statusRows(row).map((status) => (
                  <tr key={status.key}>
                    <td>{status.label}</td>
                    <td className="xp-table__num">{fmtInt(status.count)}</td>
                    <td className="xp-table__num">{fmtNum(status.star)}</td>
                    <td className="xp-table__num">{fmtNum(status.ar)}</td>
                    <td className="xp-table__num">{fmtNum(status.cs)}</td>
                    <td className="xp-table__num">{fmtNum(status.od)}</td>
                    <td className="xp-table__num">{fmtNum(status.hp)}</td>
                    <td className="xp-table__num">{fmtNum(status.bpm)}</td>
                    <td className="xp-table__num">{fmtNum(status.length, 0)}s</td>
                    <td className="xp-table__num">{fmtNum(status.maxCombo, 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}
