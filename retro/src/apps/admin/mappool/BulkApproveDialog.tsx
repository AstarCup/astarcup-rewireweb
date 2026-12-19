import { modLabel } from "@/lib/mappool";
import type { MapSelection } from "@/lib/types";
import Modal from "./Modal";

export default function BulkApproveDialog({
  maps,
  busy,
  onClose,
  onConfirm,
}: {
  maps: MapSelection[];
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal
      title="批量过审确认"
      subtitle={`将下列 ${maps.length} 张选图标记为已审核。`}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="xp-btn xp-btn--small"
            onClick={onClose}
            disabled={busy}
          >
            取消
          </button>
          <button
            type="button"
            className="xp-btn xp-btn--small xp-btn--primary"
            onClick={onConfirm}
            disabled={busy || maps.length === 0}
          >
            {busy ? "处理中…" : `确认过审 ${maps.length} 张`}
          </button>
        </>
      }
    >
      <div className="mp-bulk-wrap">
        <table className="xp-table mp-bulk-table">
          <thead>
            <tr>
              <th>MOD</th>
              <th>歌曲</th>
              <th>难度</th>
              <th>提名者</th>
            </tr>
          </thead>
          <tbody>
            {maps.map((map) => (
              <tr key={map.id}>
                <td>{modLabel(map)}</td>
                <td>{map.title}</td>
                <td>{map.version}</td>
                <td>{map.selectedByUsername || map.selectedBy || "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Modal>
  );
}
